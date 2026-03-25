import React from 'react';
import { motion, AnimatePresence } from 'motion/react';
import { 
  Wrench, 
  Plus, 
  Calendar, 
  Clock, 
  AlertTriangle, 
  CheckCircle2, 
  FileText, 
  DollarSign, 
  Search,
  Filter,
  Car,
  ChevronRight,
  Loader2,
  X,
  Upload,
  User,
  Download,
  TrendingUp,
  History
} from 'lucide-react';
import * as XLSX from 'xlsx';
import { saveAs } from 'file-saver';
import { db, handleFirestoreError, OperationType } from '../firebase';
import { collection, addDoc, onSnapshot, query, orderBy, doc, updateDoc, deleteDoc } from 'firebase/firestore';
import { format, isAfter, isBefore, addDays, parseISO, isWithinInterval } from 'date-fns';
import { es } from 'date-fns/locale';
import type { Vehicle, MaintenanceRecord } from '../types';
import { syncToGoogleSheets } from '../services/googleSheetsService';

import { useSettings } from '../SettingsContext';

const IndicatorCard = ({ title, value, icon: Icon, color, subtext }: any) => {
  const { t } = useSettings();
  return (
    <motion.div 
      initial={{ opacity: 0, y: 20 }}
      animate={{ opacity: 1, y: 0 }}
      className="glass-card p-6 flex flex-col gap-4"
    >
      <div className="flex items-center justify-between">
        <div className={`p-3 rounded-xl ${color} bg-opacity-10`}>
          <Icon className={color.replace('bg-', 'text-')} size={24} />
        </div>
      </div>
      <div>
        <p className="text-sm text-gray-500 font-medium">{title}</p>
        <div className="flex items-baseline gap-2">
          <h3 className="text-2xl font-bold mt-1">{value}</h3>
          {subtext && <span className="text-xs text-gray-400">{subtext}</span>}
        </div>
      </div>
    </motion.div>
  );
};

export const Maintenance = () => {
  const { t } = useSettings();
  const [vehicles, setVehicles] = React.useState<Vehicle[]>([]);
  const [records, setRecords] = React.useState<MaintenanceRecord[]>([]);
  const [loading, setLoading] = React.useState(true);
  const [isModalOpen, setIsModalOpen] = React.useState(false);
  const [selectedRecord, setSelectedRecord] = React.useState<MaintenanceRecord | null>(null);
  const [isConfirmingDelete, setIsConfirmingDelete] = React.useState(false);
  const [activeTab, setActiveTab] = React.useState<'list' | 'dashboard'>('list');
  const [selectedVehicleId, setSelectedVehicleId] = React.useState<string>('');
  
  const [formData, setFormData] = React.useState({
    vehicleId: '',
    type: 'Preventivo' as any,
    startDate: format(new Date(), 'yyyy-MM-dd'),
    endDate: format(new Date(), 'yyyy-MM-dd'),
    startTime: '08:00',
    endTime: '18:00',
    mileage: '',
    cost: '',
    provider: '',
    priority: 'medium' as any,
    status: 'scheduled' as any,
    invoiceUrl: ''
  });

  React.useEffect(() => {
    const qVehicles = query(collection(db, 'vehicles'));
    const qRecords = query(collection(db, 'maintenance'), orderBy('createdAt', 'desc'));

    const unsubscribeVehicles = onSnapshot(qVehicles, (snapshot) => {
      setVehicles(snapshot.docs.map(doc => ({ id: doc.id, ...doc.data() } as Vehicle)));
    });

    const unsubscribeRecords = onSnapshot(qRecords, (snapshot) => {
      setRecords(snapshot.docs.map(doc => ({ id: doc.id, ...doc.data() } as MaintenanceRecord)));
      setLoading(false);
    }, (error) => {
      handleFirestoreError(error, OperationType.LIST, 'maintenance');
      setLoading(false);
    });

    return () => {
      unsubscribeVehicles();
      unsubscribeRecords();
    };
  }, []);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const vehicle = vehicles.find(v => v.id === formData.vehicleId);
    if (!vehicle) return;

    const newRecord = {
      ...formData,
      vehicleName: `${vehicle.brand} ${vehicle.model}`,
      mileage: Number(formData.mileage),
      cost: Number(formData.cost),
      createdAt: new Date().toISOString()
    };

    try {
      if (selectedRecord) {
        await updateDoc(doc(db, 'maintenance', selectedRecord.id), newRecord);
      } else {
        await addDoc(collection(db, 'maintenance'), newRecord);
      }
      
      // Sync to Google Sheets
      syncToGoogleSheets('maintenance', newRecord);
      
      setIsModalOpen(false);
      setSelectedRecord(null);
      setFormData({
        vehicleId: '',
        type: 'Preventivo',
        startDate: format(new Date(), 'yyyy-MM-dd'),
        endDate: format(new Date(), 'yyyy-MM-dd'),
        startTime: '08:00',
        endTime: '18:00',
        mileage: '',
        cost: '',
        provider: '',
        priority: 'medium',
        status: 'scheduled',
        invoiceUrl: ''
      });
    } catch (error) {
      handleFirestoreError(error, OperationType.WRITE, 'maintenance');
    }
  };

  const handleExport = (format: 'xlsx' | 'csv') => {
    const dataToExport = records.map(rec => ({
      'Vehículo': rec.vehicleName,
      'Tipo': rec.type,
      'Fecha Inicio': rec.startDate,
      'Fecha Fin': rec.endDate,
      'Costo': rec.cost,
      'Proveedor': rec.provider,
      'Kilometraje': rec.mileage,
      'Estado': rec.status
    }));

    if (format === 'xlsx') {
      const worksheet = XLSX.utils.json_to_sheet(dataToExport);
      const workbook = XLSX.utils.book_new();
      XLSX.utils.book_append_sheet(workbook, worksheet, 'Mantenimientos');
      const excelBuffer = XLSX.write(workbook, { bookType: 'xlsx', type: 'array' });
      const data = new Blob([excelBuffer], { type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet;charset=UTF-8' });
      saveAs(data, `Reporte_Mantenimiento_${new Date().toISOString().split('T')[0]}.xlsx`);
    } else {
      const csvContent = [
        Object.keys(dataToExport[0]).join(','),
        ...dataToExport.map(row => Object.values(row).join(','))
      ].join('\n');
      const data = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
      saveAs(data, `Reporte_Mantenimiento_${new Date().toISOString().split('T')[0]}.csv`);
    }
  };

  const getPriorityColor = (priority: string) => {
    switch (priority) {
      case 'high': return 'bg-red-500';
      case 'medium': return 'bg-yellow-500';
      case 'low': return 'bg-green-500';
      default: return 'bg-gray-400';
    }
  };

  const inWorkshopCount = records.filter(r => r.status === 'in-progress').length;
  const next7DaysCount = records.filter(r => {
    const start = parseISO(r.startDate);
    const today = new Date();
    const nextWeek = addDays(today, 7);
    return isAfter(start, today) && isBefore(start, nextWeek);
  }).length;
  const overdueCount = records.filter(r => {
    const end = parseISO(r.endDate);
    return isBefore(end, new Date()) && r.status !== 'completed';
  }).length;

  if (loading) {
    return (
      <div className="p-8 flex items-center justify-center h-full">
        <Loader2 className="animate-spin text-glacier-blue" size={40} />
      </div>
    );
  }

  return (
    <div className="p-8 space-y-8">
      <div className="flex items-center justify-between">
        <div>
          <h2 className="font-display font-bold text-3xl tracking-tight">{t('maintenance_management')}</h2>
          <p className="text-gray-500">{t('maintenance_description')}</p>
        </div>
        <div className="flex items-center gap-4">
          <div className="flex items-center gap-2">
            <button 
              onClick={() => handleExport('xlsx')}
              className="btn-secondary flex items-center gap-2 text-xs py-2"
            >
              <Download size={14} /> Excel
            </button>
            <button 
              onClick={() => handleExport('csv')}
              className="btn-secondary flex items-center gap-2 text-xs py-2"
            >
              <Download size={14} /> CSV
            </button>
          </div>
          <button 
            onClick={() => {
              setSelectedRecord(null);
              setIsConfirmingDelete(false);
              setIsModalOpen(true);
            }}
            className="btn-primary flex items-center gap-2"
          >
            <Plus size={20} /> {t('register_maintenance')}
          </button>
        </div>
      </div>

      {/* Tabs */}
      <div className="flex items-center gap-4 border-b border-gray-200">
        <button 
          onClick={() => setActiveTab('list')}
          className={`pb-4 px-4 text-sm font-bold transition-all relative ${activeTab === 'list' ? 'text-glacier-blue' : 'text-gray-400 hover:text-gray-600'}`}
        >
          {t('service_schedule')}
          {activeTab === 'list' && <motion.div layoutId="tab-active" className="absolute bottom-0 left-0 right-0 h-1 bg-glacier-blue rounded-t-full" />}
        </button>
        <button 
          onClick={() => setActiveTab('dashboard')}
          className={`pb-4 px-4 text-sm font-bold transition-all relative ${activeTab === 'dashboard' ? 'text-glacier-blue' : 'text-gray-400 hover:text-gray-600'}`}
        >
          {t('expense_dashboard')}
          {activeTab === 'dashboard' && <motion.div layoutId="tab-active" className="absolute bottom-0 left-0 right-0 h-1 bg-glacier-blue rounded-t-full" />}
        </button>
      </div>

      {activeTab === 'list' ? (
        <>
          <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
            <IndicatorCard 
              title={t('units_in_workshop')} 
              value={inWorkshopCount} 
              icon={Wrench} 
              color="bg-glacier-blue" 
              subtext={t('currently')}
            />
            <IndicatorCard 
              title={t('next_7_days')} 
              value={next7DaysCount} 
              icon={Calendar} 
              color="bg-purple-500" 
              subtext={t('scheduled')}
            />
            <IndicatorCard 
              title={t('overdue_maintenance')} 
              value={overdueCount} 
              icon={AlertTriangle} 
              color="bg-red-500" 
              subtext={t('requires_attention')}
            />
          </div>

          <div className="glass-card overflow-hidden">
            <div className="p-6 border-b border-gray-100 flex items-center justify-between bg-white/50 dark:bg-white/10">
              <h3 className="font-display font-bold text-lg">{t('service_schedule')}</h3>
              <div className="flex items-center gap-4">
                <div className="relative">
                  <Search className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400" size={16} />
                  <input 
                    type="text" 
                    placeholder={t('search_placeholder')} 
                    className="pl-10 pr-4 py-2 bg-gray-50 dark:bg-gray-100 border-none rounded-xl text-sm focus:ring-2 focus:ring-glacier-blue w-64 text-black"
                  />
                </div>
                <button className="p-2 hover:bg-gray-100 rounded-xl text-gray-500">
                  <Filter size={20} />
                </button>
              </div>
            </div>

            <div className="overflow-x-auto">
              <table className="w-full text-left">
                <thead>
                  <tr className="bg-gray-50/50 text-[10px] font-bold text-gray-400 uppercase tracking-widest">
                    <th className="p-4">Vehículo</th>
                    <th className="p-4">Tipo de Servicio</th>
                    <th className="p-4">Fecha Programada</th>
                    <th className="p-4">Prioridad</th>
                    <th className="p-4">Estado</th>
                    <th className="p-4">Acciones</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-gray-100">
                  {records.map((record) => {
                    const vehicle = vehicles.find(v => v.id === record.vehicleId);
                    return (
                      <tr key={record.id} className="hover:bg-gray-50/50 transition-all group">
                        <td className="p-4">
                          <div className="flex items-center gap-3">
                            <div className="w-10 h-10 rounded-xl bg-gray-100 overflow-hidden shrink-0 border border-gray-200">
                              <img 
                                src={vehicle?.imageUrl || `https://ui-avatars.com/api/?name=${record.vehicleName}&background=f3f4f6&color=9ca3af`} 
                                alt={record.vehicleName}
                                className="w-full h-full object-cover"
                              />
                            </div>
                            <div>
                              <p className="font-bold text-sm">{record.vehicleName}</p>
                              <p className="text-[10px] text-gray-400 font-mono">{vehicle?.plate || 'S/P'}</p>
                            </div>
                          </div>
                        </td>
                        <td className="p-4">
                          <div className="flex items-center gap-2">
                            <div className="p-1.5 rounded-lg bg-glacier-blue/10 text-glacier-blue">
                              <Wrench size={14} />
                            </div>
                            <span className="text-sm font-medium">{record.type}</span>
                          </div>
                        </td>
                        <td className="p-4">
                          <div className="space-y-0.5">
                            <p className="text-sm font-bold">{format(parseISO(record.startDate), 'd MMM, yyyy', { locale: es })}</p>
                            <p className="text-[10px] text-gray-400 flex items-center gap-1">
                              <Clock size={10} /> {record.startTime} - {record.endTime}
                            </p>
                          </div>
                        </td>
                        <td className="p-4">
                          <div className="flex items-center gap-2">
                            <div className={`w-2.5 h-2.5 rounded-full ${getPriorityColor(record.priority)} animate-pulse`} />
                            <span className="text-xs font-bold capitalize">{record.priority === 'high' ? 'Alta' : record.priority === 'medium' ? 'Media' : 'Baja'}</span>
                          </div>
                        </td>
                        <td className="p-4">
                          <span className={`px-2 py-1 rounded-full text-[10px] font-bold text-white uppercase ${
                            record.status === 'completed' ? 'bg-green-500' : 
                            record.status === 'in-progress' ? 'bg-glacier-blue' : 
                            'bg-yellow-500'
                          }`}>
                            {record.status === 'completed' ? 'Completado' : 
                             record.status === 'in-progress' ? 'En Taller' : 
                             'Programado'}
                          </span>
                        </td>
                        <td className="p-4">
                          <button 
                            onClick={() => {
                              setSelectedRecord(record);
                              setFormData({
                                vehicleId: record.vehicleId,
                                type: record.type,
                                startDate: record.startDate,
                                endDate: record.endDate,
                                startTime: record.startTime || '08:00',
                                endTime: record.endTime || '18:00',
                                mileage: record.mileage.toString(),
                                cost: record.cost.toString(),
                                provider: record.provider,
                                priority: record.priority,
                                status: record.status,
                                invoiceUrl: record.invoiceUrl || ''
                              });
                              setIsConfirmingDelete(false);
                              setIsModalOpen(true);
                            }}
                            className="p-2 hover:bg-glacier-blue/10 text-glacier-blue rounded-lg transition-all"
                          >
                            <ChevronRight size={20} />
                          </button>
                        </td>
                      </tr>
                    );
                  })}
                  {records.length === 0 && (
                    <tr>
                      <td colSpan={6} className="p-12 text-center text-gray-400 italic">
                        No hay registros de mantenimiento.
                      </td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>
          </div>
        </>
      ) : (
        <div className="space-y-8">
          <div className="glass-card p-6 flex flex-col md:flex-row items-center gap-6">
            <div className="flex-1 space-y-2">
              <label className="text-sm font-bold text-gray-700">Seleccionar Unidad para Análisis</label>
              <select 
                value={selectedVehicleId}
                onChange={(e) => setSelectedVehicleId(e.target.value)}
                className="w-full p-3 bg-gray-50 border border-gray-200 rounded-xl focus:ring-2 focus:ring-glacier-blue transition-all"
              >
                <option value="">Seleccionar unidad...</option>
                {vehicles.map(v => (
                  <option key={v.id} value={v.id}>{v.brand} {v.model} ({v.plate})</option>
                ))}
              </select>
            </div>
            {selectedVehicleId && (
              <div className="flex gap-4">
                <IndicatorCard 
                  title="Gasto Total" 
                  value={`$${records.filter(r => r.vehicleId === selectedVehicleId).reduce((acc, curr) => acc + curr.cost, 0).toLocaleString()}`} 
                  icon={TrendingUp} 
                  color="bg-green-500" 
                />
                <IndicatorCard 
                  title="Servicios" 
                  value={records.filter(r => r.vehicleId === selectedVehicleId).length} 
                  icon={History} 
                  color="bg-glacier-blue" 
                />
              </div>
            )}
          </div>

          {selectedVehicleId ? (
            <div className="glass-card overflow-hidden">
              <div className="p-6 border-b border-gray-100 bg-white/50">
                <h3 className="font-display font-bold text-lg">Historial de Gastos</h3>
              </div>
              <div className="overflow-x-auto">
                <table className="w-full text-left">
                  <thead>
                    <tr className="bg-gray-50/50 text-[10px] font-bold text-gray-400 uppercase tracking-widest">
                      <th className="p-4">Fecha</th>
                      <th className="p-4">Tipo</th>
                      <th className="p-4">Proveedor</th>
                      <th className="p-4">Kilometraje</th>
                      <th className="p-4 text-right">Costo</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-gray-100">
                    {records.filter(r => r.vehicleId === selectedVehicleId).map((record) => (
                      <tr key={record.id} className="hover:bg-gray-50/50 transition-all">
                        <td className="p-4 text-sm font-medium">{format(parseISO(record.startDate), 'd MMM, yyyy', { locale: es })}</td>
                        <td className="p-4 text-sm">{record.type}</td>
                        <td className="p-4 text-sm text-gray-500">{record.provider}</td>
                        <td className="p-4 text-sm font-mono">{record.mileage.toLocaleString()} km</td>
                        <td className="p-4 text-sm font-bold text-right text-green-600">${record.cost.toLocaleString()}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          ) : (
            <div className="glass-card p-12 text-center space-y-4">
              <div className="w-16 h-16 bg-gray-100 rounded-full flex items-center justify-center mx-auto text-gray-400">
                <Car size={32} />
              </div>
              <p className="text-gray-500">Selecciona una unidad para ver su historial de mantenimiento y gastos.</p>
            </div>
          )}
        </div>
      )}

      {/* Registration Modal */}
      <AnimatePresence>
        {isModalOpen && (
          <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/50 backdrop-blur-sm">
            <motion.div 
              initial={{ opacity: 0, scale: 0.9 }}
              animate={{ opacity: 1, scale: 1 }}
              exit={{ opacity: 0, scale: 0.9 }}
              className="glass-card w-full max-w-2xl overflow-hidden max-h-[90vh] overflow-y-auto"
            >
              <div className="p-6 bg-glacier-blue text-white flex items-center justify-between sticky top-0 z-10">
                <div className="flex items-center gap-3">
                  <Wrench size={24} />
                  <h4 className="font-display font-bold text-xl">
                    {selectedRecord ? 'Editar Mantenimiento' : 'Registrar Mantenimiento'}
                  </h4>
                </div>
                <button onClick={() => setIsModalOpen(false)} className="p-2 hover:bg-white/20 rounded-lg transition-all">
                  <X size={24} />
                </button>
              </div>

              <form onSubmit={handleSubmit} className="p-8 space-y-6">
                <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                  <div className="space-y-2">
                    <label className="text-xs font-bold text-gray-400 uppercase tracking-widest">Vehículo</label>
                    <select 
                      required
                      value={formData.vehicleId}
                      onChange={(e) => setFormData({...formData, vehicleId: e.target.value})}
                      className="w-full p-3 bg-gray-50 border border-gray-200 rounded-xl focus:ring-2 focus:ring-glacier-blue transition-all"
                    >
                      <option value="">Seleccionar unidad...</option>
                      {vehicles.map(v => (
                        <option key={v.id} value={v.id}>{v.brand} {v.model} ({v.plate})</option>
                      ))}
                    </select>
                  </div>

                  <div className="space-y-2">
                    <label className="text-xs font-bold text-gray-400 uppercase tracking-widest">Tipo de Servicio</label>
                    <select 
                      required
                      value={formData.type}
                      onChange={(e) => setFormData({...formData, type: e.target.value as any})}
                      className="w-full p-3 bg-gray-50 border border-gray-200 rounded-xl focus:ring-2 focus:ring-glacier-blue transition-all"
                    >
                      <option value="Preventivo">Preventivo</option>
                      <option value="Correctivo">Correctivo</option>
                      <option value="Cambio de Aceite">Cambio de Aceite</option>
                      <option value="Llantas">Llantas</option>
                      <option value="Frenos">Frenos</option>
                    </select>
                  </div>

                  <div className="space-y-2">
                    <label className="text-xs font-bold text-gray-400 uppercase tracking-widest">Fecha Inicio</label>
                    <input 
                      required
                      type="date" 
                      value={formData.startDate}
                      onChange={(e) => setFormData({...formData, startDate: e.target.value})}
                      className="w-full p-3 bg-gray-50 border border-gray-200 rounded-xl focus:ring-2 focus:ring-glacier-blue transition-all"
                    />
                  </div>

                  <div className="space-y-2">
                    <label className="text-xs font-bold text-gray-400 uppercase tracking-widest">Fecha Fin</label>
                    <input 
                      required
                      type="date" 
                      value={formData.endDate}
                      onChange={(e) => setFormData({...formData, endDate: e.target.value})}
                      className="w-full p-3 bg-gray-50 border border-gray-200 rounded-xl focus:ring-2 focus:ring-glacier-blue transition-all"
                    />
                  </div>

                  <div className="space-y-2">
                    <label className="text-xs font-bold text-gray-400 uppercase tracking-widest">Hora Inicio</label>
                    <input 
                      type="time" 
                      value={formData.startTime}
                      onChange={(e) => setFormData({...formData, startTime: e.target.value})}
                      className="w-full p-3 bg-gray-50 border border-gray-200 rounded-xl focus:ring-2 focus:ring-glacier-blue transition-all"
                    />
                  </div>

                  <div className="space-y-2">
                    <label className="text-xs font-bold text-gray-400 uppercase tracking-widest">Hora Fin</label>
                    <input 
                      type="time" 
                      value={formData.endTime}
                      onChange={(e) => setFormData({...formData, endTime: e.target.value})}
                      className="w-full p-3 bg-gray-50 border border-gray-200 rounded-xl focus:ring-2 focus:ring-glacier-blue transition-all"
                    />
                  </div>

                  <div className="space-y-2">
                    <label className="text-xs font-bold text-gray-400 uppercase tracking-widest">Kilometraje Actual</label>
                    <input 
                      required
                      type="number" 
                      placeholder="Ej: 45000"
                      value={formData.mileage}
                      onChange={(e) => setFormData({...formData, mileage: e.target.value})}
                      className="w-full p-3 bg-gray-50 border border-gray-200 rounded-xl focus:ring-2 focus:ring-glacier-blue transition-all"
                    />
                  </div>

                  <div className="space-y-2">
                    <label className="text-xs font-bold text-gray-400 uppercase tracking-widest">Costo del Servicio</label>
                    <div className="relative">
                      <DollarSign className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400" size={18} />
                      <input 
                        required
                        type="number" 
                        placeholder="0.00"
                        value={formData.cost}
                        onChange={(e) => setFormData({...formData, cost: e.target.value})}
                        className="w-full pl-10 pr-4 py-3 bg-gray-50 border border-gray-200 rounded-xl focus:ring-2 focus:ring-glacier-blue transition-all"
                      />
                    </div>
                  </div>

                  <div className="space-y-2">
                    <label className="text-xs font-bold text-gray-400 uppercase tracking-widest">Taller / Proveedor</label>
                    <input 
                      required
                      type="text" 
                      placeholder="Nombre del taller"
                      value={formData.provider}
                      onChange={(e) => setFormData({...formData, provider: e.target.value})}
                      className="w-full p-3 bg-gray-50 border border-gray-200 rounded-xl focus:ring-2 focus:ring-glacier-blue transition-all"
                    />
                  </div>

                  <div className="space-y-2">
                    <label className="text-xs font-bold text-gray-400 uppercase tracking-widest">Prioridad</label>
                    <select 
                      value={formData.priority}
                      onChange={(e) => setFormData({...formData, priority: e.target.value as any})}
                      className="w-full p-3 bg-gray-50 border border-gray-200 rounded-xl focus:ring-2 focus:ring-glacier-blue transition-all"
                    >
                      <option value="low">Baja (Verde)</option>
                      <option value="medium">Media (Amarillo)</option>
                      <option value="high">Alta (Rojo)</option>
                    </select>
                  </div>

                  <div className="space-y-2">
                    <label className="text-xs font-bold text-gray-400 uppercase tracking-widest">Estado</label>
                    <select 
                      value={formData.status}
                      onChange={(e) => setFormData({...formData, status: e.target.value as any})}
                      className="w-full p-3 bg-gray-50 border border-gray-200 rounded-xl focus:ring-2 focus:ring-glacier-blue transition-all"
                    >
                      <option value="scheduled">Programado</option>
                      <option value="in-progress">En Taller</option>
                      <option value="completed">Completado</option>
                    </select>
                  </div>

                  <div className="space-y-2">
                    <label className="text-xs font-bold text-gray-400 uppercase tracking-widest">Factura / Recibo</label>
                    <div className="flex items-center gap-4">
                      <button type="button" className="flex-1 flex items-center justify-center gap-2 p-3 bg-gray-50 border-2 border-dashed border-gray-200 rounded-xl text-gray-500 hover:bg-gray-100 transition-all">
                        <Upload size={18} /> Adjuntar Foto
                      </button>
                    </div>
                  </div>
                </div>

                <div className="flex gap-4 pt-6 border-t border-gray-100">
                  <button type="submit" className="btn-primary flex-1 py-4 text-lg">
                    {selectedRecord ? 'Actualizar Registro' : 'Guardar Mantenimiento'}
                  </button>
                  {selectedRecord && (
                    <div className="flex-1 flex gap-2">
                      {isConfirmingDelete ? (
                        <>
                          <button 
                            type="button" 
                            onClick={async () => {
                              try {
                                await deleteDoc(doc(db, 'maintenance', selectedRecord.id));
                                setIsModalOpen(false);
                                setIsConfirmingDelete(false);
                              } catch (error) {
                                handleFirestoreError(error, OperationType.DELETE, 'maintenance');
                              }
                            }}
                            className="bg-red-500 text-white px-4 py-4 rounded-xl font-bold hover:bg-red-600 transition-all flex-1"
                          >
                            Sí, eliminar
                          </button>
                          <button 
                            type="button" 
                            onClick={() => setIsConfirmingDelete(false)}
                            className="bg-gray-100 text-gray-600 px-4 py-4 rounded-xl font-bold hover:bg-gray-200 transition-all flex-1"
                          >
                            Cancelar
                          </button>
                        </>
                      ) : (
                        <button 
                          type="button" 
                          onClick={() => setIsConfirmingDelete(true)}
                          className="bg-red-50 text-red-500 px-6 py-4 rounded-xl font-bold hover:bg-red-100 transition-all w-full"
                        >
                          Eliminar
                        </button>
                      )}
                    </div>
                  )}
                </div>
              </form>
            </motion.div>
          </div>
        )}
      </AnimatePresence>
    </div>
  );
};
