import React from 'react';
import { motion, AnimatePresence } from 'motion/react';
import { 
  ChevronLeft, 
  ChevronRight, 
  Calendar as CalendarIcon, 
  Clock, 
  User, 
  Phone, 
  MapPin, 
  DollarSign, 
  Edit2, 
  Trash2, 
  X,
  Loader2,
  Filter,
  Car,
  Wrench,
  Download
} from 'lucide-react';
import { 
  format, 
  addMonths, 
  subMonths, 
  addYears,
  subYears,
  addWeeks,
  subWeeks,
  addDays,
  subDays,
  startOfMonth, 
  endOfMonth, 
  startOfWeek, 
  endOfWeek, 
  isSameMonth, 
  isSameDay, 
  eachDayOfInterval,
  startOfYear,
  endOfYear,
  isWithinInterval,
  parseISO,
  startOfDay,
  endOfDay,
  differenceInDays
} from 'date-fns';
import * as XLSX from 'xlsx';
import { saveAs } from 'file-saver';
import { es } from 'date-fns/locale';
import { db, handleFirestoreError, OperationType, createNotification } from '../firebase';
import { useSettings } from '../SettingsContext';
import { toast } from 'sonner';
import { collection, onSnapshot, query, deleteDoc, doc, updateDoc, orderBy } from 'firebase/firestore';
import type { Reservation, MaintenanceRecord, Vehicle } from '../types';

type ViewType = 'month' | 'week' | 'year' | 'day';

export const ReservationsCalendar = () => {
  const { t } = useSettings();
  const [currentDate, setCurrentDate] = React.useState(new Date());
  const [view, setView] = React.useState<ViewType>('month');
  const [reservations, setReservations] = React.useState<Reservation[]>([]);
  const [maintenanceRecords, setMaintenanceRecords] = React.useState<MaintenanceRecord[]>([]);
  const [vehicles, setVehicles] = React.useState<Vehicle[]>([]);
  const [selectedVehicleId, setSelectedVehicleId] = React.useState<string>('all');
  const [loading, setLoading] = React.useState(true);
  const [selectedReservation, setSelectedReservation] = React.useState<Reservation | null>(null);
  const [selectedMaintenance, setSelectedMaintenance] = React.useState<MaintenanceRecord | null>(null);
  const [isEditing, setIsEditing] = React.useState(false);
  const [daySelection, setDaySelection] = React.useState<{ day: Date; events: (Reservation | MaintenanceRecord)[] } | null>(null);
  const [isExportModalOpen, setIsExportModalOpen] = React.useState(false);
  const [exportFormat, setExportFormat] = React.useState<'xlsx' | 'csv'>('xlsx');

  React.useEffect(() => {
    const qRes = query(collection(db, 'reservations'));
    const qMaint = query(collection(db, 'maintenance'));
    const qVehicles = query(collection(db, 'vehicles'), orderBy('brand'));

    const unsubscribeVehicles = onSnapshot(qVehicles, (snapshot) => {
      setVehicles(snapshot.docs.map(doc => ({ id: doc.id, ...doc.data() } as Vehicle)));
    });

    const unsubscribeRes = onSnapshot(qRes, (snapshot) => {
      const list = snapshot.docs.map(doc => ({ id: doc.id, ...doc.data() } as Reservation));
      setReservations(list);
    }, (error) => {
      handleFirestoreError(error, OperationType.LIST, 'reservations');
    });

    const unsubscribeMaint = onSnapshot(qMaint, (snapshot) => {
      const list = snapshot.docs.map(doc => ({ id: doc.id, ...doc.data() } as MaintenanceRecord));
      setMaintenanceRecords(list);
      setLoading(false);
    }, (error) => {
      handleFirestoreError(error, OperationType.LIST, 'maintenance');
      setLoading(false);
    });

    return () => {
      unsubscribeVehicles();
      unsubscribeRes();
      unsubscribeMaint();
    };
  }, []);

  const getStatusColor = (status: string, isMaintenance = false) => {
    if (isMaintenance) return 'bg-red-500';
    switch (status) {
      case 'confirmed': return 'bg-green-500';
      case 'pending': return 'bg-yellow-500';
      default: return 'bg-gray-300';
    }
  };

  const getEventsForDay = (day: Date) => {
    const filteredRes = selectedVehicleId === 'all' 
      ? reservations 
      : reservations.filter(r => r.vehicleId === selectedVehicleId);
    
    const filteredMaint = selectedVehicleId === 'all'
      ? maintenanceRecords
      : maintenanceRecords.filter(m => m.vehicleId === selectedVehicleId);

    const dayRes = filteredRes.filter(res => {
      const start = startOfDay(parseISO(res.startDate));
      const end = endOfDay(parseISO(res.endDate));
      return isWithinInterval(startOfDay(day), { start, end });
    });

    const dayMaint = filteredMaint.filter(m => {
      const start = startOfDay(parseISO(m.startDate));
      const end = endOfDay(parseISO(m.endDate));
      return isWithinInterval(startOfDay(day), { start, end });
    });

    return [...dayRes, ...dayMaint];
  };

  const [isDeleteModalOpen, setIsDeleteModalOpen] = React.useState(false);
  const [itemToDelete, setItemToDelete] = React.useState<{ id: string; type: 'reservations' | 'maintenance' } | null>(null);

  const handleDeleteClick = (id: string, type: 'reservations' | 'maintenance') => {
    setItemToDelete({ id, type });
    setIsDeleteModalOpen(true);
  };

  const confirmDelete = async () => {
    if (!itemToDelete) return;
    
    try {
      await deleteDoc(doc(db, itemToDelete.type, itemToDelete.id));
      setIsDeleteModalOpen(false);
      setItemToDelete(null);
      setSelectedReservation(null);
      setSelectedMaintenance(null);
    } catch (error) {
      handleFirestoreError(error, OperationType.DELETE, itemToDelete.type);
    }
  };

  const handleUpdate = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedReservation) return;
    try {
      await updateDoc(doc(db, 'reservations', selectedReservation.id), {
        ...selectedReservation
      });
      setIsEditing(false);
      setSelectedReservation(null);
      toast.success(t('reservation_updated'));
    } catch (error) {
      handleFirestoreError(error, OperationType.UPDATE, 'reservations');
    }
  };

  const renderWeekView = () => {
    const start = startOfWeek(currentDate);
    const end = endOfWeek(currentDate);
    const days = eachDayOfInterval({ start, end });

    return (
      <div className="grid grid-cols-7 gap-4">
        {days.map((day) => {
          const dayEvents = getEventsForDay(day);
          return (
            <div key={day.toISOString()} className="glass-card p-4 min-h-[300px] flex flex-col">
              <div className={`text-center p-2 rounded-xl mb-4 ${isSameDay(day, new Date()) ? 'bg-glacier-blue text-white' : 'bg-gray-50'}`}>
                <p className="text-[10px] font-bold uppercase tracking-widest opacity-70">{format(day, 'EEE', { locale: es })}</p>
                <p className="text-xl font-bold">{format(day, 'd')}</p>
              </div>
              <div className="flex-1 space-y-2">
                {dayEvents.map(event => {
                  const isMaint = 'priority' in event;
                  return (
                    <div 
                      key={event.id} 
                      onClick={() => isMaint ? setSelectedMaintenance(event as MaintenanceRecord) : setSelectedReservation(event as Reservation)}
                      className={`p-2 rounded-xl text-[10px] text-white font-bold cursor-pointer hover:scale-105 transition-all ${getStatusColor(event.status, isMaint)} shadow-sm`}
                    >
                      <p className="truncate">{event.vehicleName}</p>
                      <p className="truncate opacity-80">{'clientName' in event ? event.clientName : (event as MaintenanceRecord).type}</p>
                    </div>
                  );
                })}
              </div>
            </div>
          );
        })}
      </div>
    );
  };

  const renderDayView = () => {
    const dayEvents = getEventsForDay(currentDate);
    return (
      <div className="glass-card p-8 space-y-6">
        <div className="flex items-center justify-between border-b border-gray-100 pb-4">
          <h4 className="font-display font-bold text-xl">Operaciones para hoy</h4>
          <span className="text-sm text-gray-400">{format(currentDate, "PPPP", { locale: es })}</span>
        </div>
        <div className="space-y-4">
          {dayEvents.map(event => {
            const isMaint = 'priority' in event;
            return (
              <div 
                key={event.id} 
                onClick={() => isMaint ? setSelectedMaintenance(event as MaintenanceRecord) : setSelectedReservation(event as Reservation)}
                className="flex items-center gap-4 p-4 rounded-2xl bg-gray-50 hover:bg-white hover:shadow-md transition-all cursor-pointer border border-transparent hover:border-glacier-blue/20"
              >
                <div className={`w-12 h-12 rounded-xl flex items-center justify-center text-white ${getStatusColor(event.status, isMaint)}`}>
                  {isMaint ? <Wrench size={24} /> : <Car size={24} />}
                </div>
                <div className="flex-1">
                  <p className="font-bold text-lg">{event.vehicleName}</p>
                  <p className="text-sm text-gray-500">
                    {'clientName' in event ? event.clientName : (event as MaintenanceRecord).type} • {('deliveryTime' in event ? `${event.deliveryTime}${event.estimatedReceptionTime ? ` - ${event.estimatedReceptionTime}` : ''}` : (event as MaintenanceRecord).startTime) || 'Sin hora'}
                  </p>
                </div>
                <div className="text-right">
                  <p className="font-bold text-green-600">
                    ${'price' in event ? event.price?.toLocaleString() : (event as MaintenanceRecord).cost.toLocaleString()}
                  </p>
                  <span className={`text-[10px] font-bold uppercase px-2 py-1 rounded-full text-white ${getStatusColor(event.status, isMaint)}`}>
                    {isMaint ? 'Mantenimiento' : event.status}
                  </span>
                </div>
              </div>
            );
          })}
          {dayEvents.length === 0 && (
            <div className="py-12 text-center text-gray-400 italic">
              No hay operaciones programadas para este día.
            </div>
          )}
        </div>
      </div>
    );
  };

  const handleExport = (formatType: 'xlsx' | 'csv', range: 'weekly' | 'monthly' | 'yearly' | 'all') => {
    let filteredReservations = [...reservations];
    let rangeLabel = 'Completo';

    // Filter by vehicle if one is selected
    if (selectedVehicleId !== 'all') {
      filteredReservations = filteredReservations.filter(res => res.vehicleId === selectedVehicleId);
    }

    if (range !== 'all') {
      let start: Date;
      let end: Date;

      if (range === 'weekly') {
        start = startOfWeek(currentDate, { weekStartsOn: 0 });
        end = endOfWeek(currentDate, { weekStartsOn: 0 });
        rangeLabel = `Semana_${format(start, 'dd-MM')}_al_${format(end, 'dd-MM')}`;
      } else if (range === 'monthly') {
        start = startOfMonth(currentDate);
        end = endOfMonth(currentDate);
        rangeLabel = `Mes_${format(start, 'MMMM', { locale: es })}`;
      } else if (range === 'yearly') {
        start = startOfYear(currentDate);
        end = endOfYear(currentDate);
        rangeLabel = `Año_${format(start, 'yyyy')}`;
      }

      filteredReservations = filteredReservations.filter(res => {
        const resStart = parseISO(res.startDate);
        const resEnd = parseISO(res.endDate);
        return (
          isWithinInterval(resStart, { start, end }) ||
          isWithinInterval(resEnd, { start, end }) ||
          (resStart < start && resEnd > end)
        );
      });
    }

    if (filteredReservations.length === 0) {
      toast.error(t('no_reservations_found'));
      return;
    }

    const dataToExport = filteredReservations.map(res => ({
      'Vendedor': res.sellerName || 'N/A',
      'Cliente': res.clientName,
      'Teléfono': res.clientPhone || 'N/A',
      'Unidad': res.vehicleName,
      'Tipo de Servicio': res.serviceType === 'otros' ? res.otherServiceType : (res.serviceType || 'N/A'),
      'Destino': res.destination || 'N/A',
      'Precio': res.price,
      'Inicio': res.startDate,
      'Fin': res.endDate,
      'Duración (días)': differenceInDays(parseISO(res.endDate), parseISO(res.startDate)) + 1,
      'Hora Entrega': res.deliveryTime || 'N/A',
      'Hora Recepción': res.estimatedReceptionTime || 'N/A'
    }));

    const vehicleLabel = selectedVehicleId === 'all' ? 'Todas_Unidades' : `Unidad_${filteredReservations[0]?.vehicleName.replace(/\s+/g, '_')}`;

    if (formatType === 'xlsx') {
      const worksheet = XLSX.utils.json_to_sheet(dataToExport);
      const workbook = XLSX.utils.book_new();
      XLSX.utils.book_append_sheet(workbook, worksheet, 'Reservaciones');
      const excelBuffer = XLSX.write(workbook, { bookType: 'xlsx', type: 'array' });
      const data = new Blob([excelBuffer], { type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet;charset=UTF-8' });
      saveAs(data, `Reporte_Reservaciones_${vehicleLabel}_${rangeLabel}_${new Date().toISOString().split('T')[0]}.xlsx`);
    } else {
      const csvContent = [
        Object.keys(dataToExport[0]).join(','),
        ...dataToExport.map(row => Object.values(row).join(','))
      ].join('\n');
      const data = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
      saveAs(data, `Reporte_Reservaciones_${vehicleLabel}_${rangeLabel}_${new Date().toISOString().split('T')[0]}.csv`);
    }
    setIsExportModalOpen(false);
  };

  const renderHeader = () => (
    <div className="flex flex-col lg:flex-row items-center justify-between gap-4 mb-4 md:mb-8">
      <div className="flex flex-col sm:flex-row items-center gap-4 w-full lg:w-auto">
        <h3 className="font-display font-bold text-xl md:text-2xl capitalize text-center sm:text-left">
          {format(currentDate, view === 'year' ? 'yyyy' : 'MMMM yyyy', { locale: es })}
        </h3>
        <div className="flex items-center bg-white dark:bg-white/10 rounded-xl border border-gray-200 p-1 w-full sm:w-auto justify-center">
          <button onClick={() => {
            if (view === 'year') setCurrentDate(subYears(currentDate, 1));
            else if (view === 'month') setCurrentDate(subMonths(currentDate, 1));
            else if (view === 'week') setCurrentDate(subWeeks(currentDate, 1));
            else setCurrentDate(subDays(currentDate, 1));
          }} className="p-2 hover:bg-gray-50 dark:hover:bg-white/10 rounded-lg"><ChevronLeft size={18} /></button>
          <button onClick={() => setCurrentDate(new Date())} className="px-3 py-1 text-xs font-bold hover:bg-gray-50 dark:hover:bg-white/10 rounded-lg">{t('today')}</button>
          <button onClick={() => {
            if (view === 'year') setCurrentDate(addYears(currentDate, 1));
            else if (view === 'month') setCurrentDate(addMonths(currentDate, 1));
            else if (view === 'week') setCurrentDate(addWeeks(currentDate, 1));
            else setCurrentDate(addDays(currentDate, 1));
          }} className="p-2 hover:bg-gray-50 dark:hover:bg-white/10 rounded-lg"><ChevronRight size={18} /></button>
        </div>
      </div>

      <div className="flex flex-wrap items-center justify-center gap-2 md:gap-4 w-full lg:w-auto">
        <div className="flex items-center gap-2">
          <button 
            onClick={() => { setExportFormat('xlsx'); setIsExportModalOpen(true); }}
            className="btn-secondary flex items-center gap-2 text-[10px] md:text-xs py-2 px-3"
          >
            <Download size={14} /> Excel
          </button>
          <button 
            onClick={() => { setExportFormat('csv'); setIsExportModalOpen(true); }}
            className="btn-secondary flex items-center gap-2 text-[10px] md:text-xs py-2 px-3"
          >
            <Download size={14} /> CSV
          </button>
        </div>

        <div className="flex items-center gap-2 bg-white dark:bg-white/10 p-2 rounded-xl border border-gray-200">
          <Filter size={16} className="text-gray-400 ml-1" />
          <select 
            value={selectedVehicleId}
            onChange={(e) => setSelectedVehicleId(e.target.value)}
            className="text-[10px] md:text-xs font-bold bg-transparent border-none focus:ring-0 pr-6 text-black"
          >
            <option value="all">{t('all_units')}</option>
            {vehicles.map(v => (
              <option key={v.id} value={v.id} className="text-black">{v.brand} {v.model} ({v.plate})</option>
            ))}
          </select>
        </div>

        <div className="flex items-center gap-1 bg-white dark:bg-white/10 p-1 rounded-xl border border-gray-200">
          {(['month', 'week', 'year', 'day'] as ViewType[]).map((v) => (
            <button
              key={v}
              onClick={() => setView(v)}
              className={`px-2 md:px-4 py-1.5 md:py-2 rounded-lg text-[10px] md:text-xs font-bold transition-all capitalize ${view === v ? 'bg-glacier-blue text-white shadow-sm' : 'text-gray-500 hover:bg-gray-50 dark:hover:bg-white/10'}`}
            >
              {v === 'month' ? t('month') : v === 'week' ? t('week') : v === 'year' ? t('year') : t('day')}
            </button>
          ))}
        </div>
      </div>
    </div>
  );

  const renderMonthView = () => {
    const monthStart = startOfMonth(currentDate);
    const monthEnd = endOfMonth(monthStart);
    const startDate = startOfWeek(monthStart);
    const endDate = endOfWeek(monthEnd);
    const days = eachDayOfInterval({ start: startDate, end: endDate });

    return (
      <div className="grid grid-cols-7 gap-px bg-gray-200 border border-gray-200 rounded-2xl overflow-hidden shadow-sm">
        {['Dom', 'Lun', 'Mar', 'Mié', 'Jue', 'Vie', 'Sáb'].map(day => (
          <div key={day} className="bg-gray-50 p-2 md:p-4 text-center text-[8px] md:text-xs font-bold text-gray-400 uppercase tracking-widest">
            {day}
          </div>
        ))}
        {days.map((day, i) => {
          const dayEvents = getEventsForDay(day);
          return (
            <div 
              key={i} 
              className={`min-h-[80px] md:min-h-[120px] bg-white p-1 md:p-2 transition-all hover:bg-gray-50 cursor-pointer ${!isSameMonth(day, monthStart) ? 'text-gray-300' : ''}`}
              onClick={() => {
                if (dayEvents.length > 0) {
                  setDaySelection({ day, events: dayEvents });
                }
              }}
            >
              <div className="flex justify-between items-start mb-1 md:mb-2">
                <span className={`text-xs md:text-sm font-bold ${isSameDay(day, new Date()) ? 'bg-glacier-blue text-white w-5 h-5 md:w-7 md:h-7 flex items-center justify-center rounded-full' : ''}`}>
                  {format(day, 'd')}
                </span>
              </div>
              <div className="space-y-0.5 md:space-y-1">
                {dayEvents.slice(0, 3).map(event => {
                  const isMaint = 'priority' in event;
                  return (
                    <div 
                      key={event.id} 
                      className={`text-[8px] md:text-[10px] p-0.5 md:p-1 rounded text-white font-bold truncate ${getStatusColor(event.status, isMaint)}`}
                      title={`${event.vehicleName} - ${'clientName' in event ? event.clientName : (event as MaintenanceRecord).type}`}
                    >
                      {event.vehicleName}
                    </div>
                  );
                })}
                {dayEvents.length > 3 && (
                  <p className="text-[8px] text-gray-400 font-bold">+{dayEvents.length - 3}</p>
                )}
                {dayEvents.length === 0 && (
                  <div className="w-full h-0.5 md:h-1 bg-gray-100 rounded-full mt-1 md:mt-2"></div>
                )}
              </div>
            </div>
          );
        })}
      </div>
    );
  };

  const renderYearView = () => {
    const months = Array.from({ length: 12 }, (_, i) => addMonths(startOfYear(currentDate), i));
    return (
      <div className="grid grid-cols-1 md:grid-cols-3 lg:grid-cols-4 gap-6">
        {months.map((month, i) => (
          <div key={i} className="glass-card p-4">
            <h4 className="font-bold text-center mb-4 capitalize">{format(month, 'MMMM', { locale: es })}</h4>
            <div className="grid grid-cols-7 gap-1 text-[8px] text-center">
              {['D', 'L', 'M', 'M', 'J', 'V', 'S'].map((d, index) => <div key={index} className="font-bold text-gray-400">{d}</div>)}
              {eachDayOfInterval({ start: startOfWeek(startOfMonth(month)), end: endOfWeek(endOfMonth(month)) }).map((day, j) => {
                const dayEvents = getEventsForDay(day);
                const hasEvents = dayEvents.length > 0;
                return (
                  <div 
                    key={j} 
                    className={`w-4 h-4 rounded-sm flex items-center justify-center ${!isSameMonth(day, month) ? 'opacity-0' : hasEvents ? getStatusColor(dayEvents[0].status, 'priority' in dayEvents[0]) : 'bg-gray-100'}`}
                  >
                    {isSameMonth(day, month) && <span className={hasEvents ? 'text-white' : 'text-gray-400'}>{format(day, 'd')}</span>}
                  </div>
                );
              })}
            </div>
          </div>
        ))}
      </div>
    );
  };

  if (loading) {
    return (
      <div className="p-8 flex items-center justify-center h-full">
        <Loader2 className="animate-spin text-glacier-blue" size={40} />
      </div>
    );
  }

  return (
    <div className="p-4 md:p-8 space-y-4 md:space-y-8">
      {renderHeader()}
      
      <AnimatePresence mode="wait">
        <motion.div
          key={view + currentDate.toISOString()}
          initial={{ opacity: 0, x: 20 }}
          animate={{ opacity: 1, x: 0 }}
          exit={{ opacity: 0, x: -20 }}
          transition={{ duration: 0.2 }}
        >
          {view === 'month' && renderMonthView()}
          {view === 'year' && renderYearView()}
          {view === 'week' && renderWeekView()}
          {view === 'day' && renderDayView()}
        </motion.div>
      </AnimatePresence>

      {/* Export Range Modal */}
      <AnimatePresence>
        {isExportModalOpen && (
          <div className="fixed inset-0 z-[70] flex items-center justify-center p-4 bg-black/50 backdrop-blur-sm">
            <motion.div 
              initial={{ opacity: 0, scale: 0.9 }}
              animate={{ opacity: 1, scale: 1 }}
              exit={{ opacity: 0, scale: 0.9 }}
              className="glass-card w-full max-w-md overflow-hidden"
            >
              <div className="p-6 bg-glacier-blue text-white flex items-center justify-between">
                <div className="flex items-center gap-3">
                  <Download size={24} />
                  <h4 className="font-display font-bold text-xl">Exportar Reporte ({exportFormat.toUpperCase()})</h4>
                </div>
                <button onClick={() => setIsExportModalOpen(false)} className="p-2 hover:bg-white/20 rounded-lg transition-all">
                  <X size={24} />
                </button>
              </div>

              <div className="p-8 space-y-6">
                <p className="text-gray-600 text-center">Selecciona el rango de tiempo para el reporte:</p>
                
                <div className="grid grid-cols-1 gap-3">
                  <button 
                    onClick={() => handleExport(exportFormat, 'weekly')}
                    className="w-full p-4 rounded-xl border border-gray-200 hover:border-glacier-blue hover:bg-glacier-blue/5 transition-all text-left group"
                  >
                    <div className="flex items-center justify-between">
                      <div>
                        <p className="font-bold text-gray-700 group-hover:text-glacier-blue">Semanal</p>
                        <p className="text-xs text-gray-400">Reporte de la semana actual</p>
                      </div>
                      <ChevronRight size={18} className="text-gray-300 group-hover:text-glacier-blue" />
                    </div>
                  </button>

                  <button 
                    onClick={() => handleExport(exportFormat, 'monthly')}
                    className="w-full p-4 rounded-xl border border-gray-200 hover:border-glacier-blue hover:bg-glacier-blue/5 transition-all text-left group"
                  >
                    <div className="flex items-center justify-between">
                      <div>
                        <p className="font-bold text-gray-700 group-hover:text-glacier-blue">Mensual</p>
                        <p className="text-xs text-gray-400">Reporte del mes actual</p>
                      </div>
                      <ChevronRight size={18} className="text-gray-300 group-hover:text-glacier-blue" />
                    </div>
                  </button>

                  <button 
                    onClick={() => handleExport(exportFormat, 'yearly')}
                    className="w-full p-4 rounded-xl border border-gray-200 hover:border-glacier-blue hover:bg-glacier-blue/5 transition-all text-left group"
                  >
                    <div className="flex items-center justify-between">
                      <div>
                        <p className="font-bold text-gray-700 group-hover:text-glacier-blue">Anual</p>
                        <p className="text-xs text-gray-400">Reporte del año actual</p>
                      </div>
                      <ChevronRight size={18} className="text-gray-300 group-hover:text-glacier-blue" />
                    </div>
                  </button>

                  <button 
                    onClick={() => handleExport(exportFormat, 'all')}
                    className="w-full p-4 rounded-xl border border-gray-200 hover:border-glacier-blue hover:bg-glacier-blue/5 transition-all text-left group"
                  >
                    <div className="flex items-center justify-between">
                      <div>
                        <p className="font-bold text-gray-700 group-hover:text-glacier-blue">Todos los registros</p>
                        <p className="text-xs text-gray-400">Exportar toda la base de datos</p>
                      </div>
                      <ChevronRight size={18} className="text-gray-300 group-hover:text-glacier-blue" />
                    </div>
                  </button>
                </div>

                <button 
                  onClick={() => setIsExportModalOpen(false)}
                  className="w-full py-3 text-gray-500 font-bold hover:bg-gray-100 rounded-xl transition-all"
                >
                  Cancelar
                </button>
              </div>
            </motion.div>
          </div>
        )}
      </AnimatePresence>

      {/* Reservation Detail/Edit Modal */}
      <AnimatePresence>
        {selectedReservation && (
          <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/50 backdrop-blur-sm">
            <motion.div 
              initial={{ opacity: 0, scale: 0.9 }}
              animate={{ opacity: 1, scale: 1 }}
              exit={{ opacity: 0, scale: 0.9 }}
              className="glass-card w-full max-w-lg overflow-hidden max-h-[90vh] overflow-y-auto"
            >
              <div className={`p-6 text-white flex items-center justify-between sticky top-0 z-10 ${getStatusColor(selectedReservation.status)}`}>
                <div className="flex items-center gap-3">
                  <CalendarIcon size={24} />
                  <h4 className="font-display font-bold text-xl">{isEditing ? 'Editar Reservación' : 'Detalles de Reservación'}</h4>
                </div>
                <button onClick={() => { setSelectedReservation(null); setIsEditing(false); }} className="p-2 hover:bg-white/20 rounded-lg transition-all">
                  <X size={24} />
                </button>
              </div>

              {isEditing ? (
                <form onSubmit={handleUpdate} className="p-8 space-y-4">
                  <div className="grid grid-cols-2 gap-4">
                    <div className="space-y-1">
                      <label className="text-[10px] font-bold text-gray-400 uppercase tracking-widest">Cliente</label>
                      <input 
                        type="text" 
                        value={selectedReservation.clientName}
                        onChange={(e) => setSelectedReservation({...selectedReservation, clientName: e.target.value})}
                        className="w-full p-2 bg-gray-50 border border-gray-200 rounded-lg text-sm"
                      />
                    </div>
                    <div className="space-y-1">
                      <label className="text-[10px] font-bold text-gray-400 uppercase tracking-widest">Teléfono</label>
                      <input 
                        type="text" 
                        value={selectedReservation.clientPhone}
                        onChange={(e) => setSelectedReservation({...selectedReservation, clientPhone: e.target.value})}
                        className="w-full p-2 bg-gray-50 border border-gray-200 rounded-lg text-sm"
                      />
                    </div>
                    <div className="space-y-1">
                      <label className="text-[10px] font-bold text-gray-400 uppercase tracking-widest">Inicio</label>
                      <input 
                        type="date" 
                        value={selectedReservation.startDate}
                        onChange={(e) => setSelectedReservation({...selectedReservation, startDate: e.target.value})}
                        className="w-full p-2 bg-gray-50 border border-gray-200 rounded-lg text-sm"
                      />
                    </div>
                    <div className="space-y-1">
                      <label className="text-[10px] font-bold text-gray-400 uppercase tracking-widest">Fin</label>
                      <input 
                        type="date" 
                        value={selectedReservation.endDate}
                        onChange={(e) => setSelectedReservation({...selectedReservation, endDate: e.target.value})}
                        className="w-full p-2 bg-gray-50 border border-gray-200 rounded-lg text-sm"
                      />
                    </div>
                    <div className="space-y-1">
                      <label className="text-[10px] font-bold text-gray-400 uppercase tracking-widest">Hora Entrega</label>
                      <input 
                        type="time" 
                        value={selectedReservation.deliveryTime}
                        onChange={(e) => setSelectedReservation({...selectedReservation, deliveryTime: e.target.value})}
                        className="w-full p-2 bg-gray-50 border border-gray-200 rounded-lg text-sm"
                      />
                    </div>
                    <div className="space-y-1">
                      <label className="text-[10px] font-bold text-gray-400 uppercase tracking-widest">Hora Recepción</label>
                      <input 
                        type="time" 
                        value={selectedReservation.estimatedReceptionTime}
                        onChange={(e) => setSelectedReservation({...selectedReservation, estimatedReceptionTime: e.target.value})}
                        className="w-full p-2 bg-gray-50 border border-gray-200 rounded-lg text-sm"
                      />
                    </div>
                    <div className="space-y-1">
                      <label className="text-[10px] font-bold text-gray-400 uppercase tracking-widest">Tipo de Servicio</label>
                      <select 
                        value={selectedReservation.serviceType || 'turismo'}
                        onChange={(e) => setSelectedReservation({...selectedReservation, serviceType: e.target.value as any})}
                        className="w-full p-2 bg-gray-50 border border-gray-200 rounded-lg text-sm"
                      >
                        <option value="turismo">Turismo y excursiones</option>
                        <option value="escolar">Viajes escolares</option>
                        <option value="corporativo">Viajes corporativos</option>
                        <option value="familiar">Viajes familiares</option>
                        <option value="otros">Otros</option>
                      </select>
                    </div>
                    {selectedReservation.serviceType === 'otros' && (
                      <div className="space-y-1">
                        <label className="text-[10px] font-bold text-gray-400 uppercase tracking-widest">Especifique</label>
                        <input 
                          type="text" 
                          value={selectedReservation.otherServiceType || ''}
                          onChange={(e) => setSelectedReservation({...selectedReservation, otherServiceType: e.target.value})}
                          className="w-full p-2 bg-gray-50 border border-gray-200 rounded-lg text-sm"
                        />
                      </div>
                    )}
                    <div className="space-y-1">
                      <label className="text-[10px] font-bold text-gray-400 uppercase tracking-widest">Precio</label>
                      <input 
                        type="number" 
                        value={selectedReservation.price}
                        onChange={(e) => setSelectedReservation({...selectedReservation, price: parseFloat(e.target.value)})}
                        className="w-full p-2 bg-gray-50 border border-gray-200 rounded-lg text-sm"
                      />
                    </div>
                    <div className="space-y-1">
                      <label className="text-[10px] font-bold text-gray-400 uppercase tracking-widest">Estado</label>
                      <select 
                        value={selectedReservation.status}
                        onChange={async (e) => {
                          const newStatus = e.target.value as any;
                          setSelectedReservation({...selectedReservation, status: newStatus});
                          try {
                            await updateDoc(doc(db, 'reservations', selectedReservation.id), {
                              status: newStatus
                            });
                            if (newStatus === 'confirmed') {
                              await createNotification(
                                'Reservación Confirmada',
                                `La unidad ${selectedReservation.vehicleName} ha sido confirmada para ${selectedReservation.clientName}.`,
                                'success'
                              );
                            }
                          } catch (error) {
                            handleFirestoreError(error, OperationType.UPDATE, 'reservations');
                          }
                        }}
                        className="w-full p-2 bg-gray-50 border border-gray-200 rounded-lg text-sm font-bold"
                      >
                        <option value="confirmed">✅ Reservado (Confirmado)</option>
                        <option value="pending">⏳ Por confirmar (Apartado)</option>
                      </select>
                    </div>
                  </div>
                  <div className="space-y-1">
                    <label className="text-[10px] font-bold text-gray-400 uppercase tracking-widest">Notas</label>
                    <textarea 
                      value={selectedReservation.notes}
                      onChange={(e) => setSelectedReservation({...selectedReservation, notes: e.target.value})}
                      className="w-full p-2 bg-gray-50 border border-gray-200 rounded-lg text-sm h-20"
                    />
                  </div>
                  <div className="flex gap-4 pt-4">
                    <button type="submit" className="btn-primary flex-1">Guardar Todo</button>
                    <button type="button" onClick={() => setIsEditing(false)} className="btn-secondary flex-1">Cerrar</button>
                  </div>
                </form>
              ) : (
                <div className="p-8 space-y-6">
                  <div className="grid grid-cols-2 gap-6">
                    <div className="space-y-1">
                      <p className="text-[10px] font-bold text-gray-400 uppercase tracking-widest">Unidad</p>
                      <p className="font-bold flex items-center gap-2"><Car size={16} className="text-glacier-blue" /> {selectedReservation.vehicleName}</p>
                    </div>
                    <div className="space-y-1">
                      <p className="text-[10px] font-bold text-gray-400 uppercase tracking-widest">Estado Actual</p>
                      <div className="flex items-center gap-2">
                        <span className={`px-2 py-1 rounded-full text-[10px] font-bold text-white uppercase ${getStatusColor(selectedReservation.status)}`}>
                          {selectedReservation.status === 'confirmed' ? 'Reservado' : 'Por Confirmar'}
                        </span>
                        {selectedReservation.status === 'pending' && (
                          <button 
                            onClick={async () => {
                              try {
                                await updateDoc(doc(db, 'reservations', selectedReservation.id), { status: 'confirmed' });
                                setSelectedReservation({...selectedReservation, status: 'confirmed'});
                                await createNotification(
                                  'Reservación Confirmada',
                                  `La unidad ${selectedReservation.vehicleName} ha sido confirmada para ${selectedReservation.clientName}.`,
                                  'success'
                                );
                              } catch (error) {
                                handleFirestoreError(error, OperationType.UPDATE, 'reservations');
                              }
                            }}
                            className="text-[10px] font-bold text-green-600 hover:underline"
                          >
                            Confirmar ahora
                          </button>
                        )}
                      </div>
                    </div>
                    <div className="space-y-1">
                      <p className="text-[10px] font-bold text-gray-400 uppercase tracking-widest">Cliente</p>
                      <p className="font-bold flex items-center gap-2"><User size={16} className="text-glacier-blue" /> {selectedReservation.clientName}</p>
                    </div>
                    <div className="space-y-1">
                      <p className="text-[10px] font-bold text-gray-400 uppercase tracking-widest">Teléfono</p>
                      <p className="font-bold flex items-center gap-2"><Phone size={16} className="text-glacier-blue" /> {selectedReservation.clientPhone || 'N/A'}</p>
                    </div>
                    <div className="space-y-1">
                      <p className="text-[10px] font-bold text-gray-400 uppercase tracking-widest">Desde</p>
                      <p className="font-bold">{selectedReservation.startDate}</p>
                    </div>
                    <div className="space-y-1">
                      <p className="text-[10px] font-bold text-gray-400 uppercase tracking-widest">Hasta</p>
                      <p className="font-bold">{selectedReservation.endDate}</p>
                    </div>
                    <div className="space-y-1">
                      <p className="text-[10px] font-bold text-gray-400 uppercase tracking-widest">Hora Entrega</p>
                      <p className="font-bold flex items-center gap-2"><Clock size={16} className="text-glacier-blue" /> {selectedReservation.deliveryTime || 'N/A'}</p>
                    </div>
                    <div className="space-y-1">
                      <p className="text-[10px] font-bold text-gray-400 uppercase tracking-widest">Hora Recepción</p>
                      <p className="font-bold flex items-center gap-2"><Clock size={16} className="text-glacier-blue" /> {selectedReservation.estimatedReceptionTime || 'N/A'}</p>
                    </div>
                    <div className="space-y-1">
                      <p className="text-[10px] font-bold text-gray-400 uppercase tracking-widest">Tipo de Servicio</p>
                      <p className="font-bold flex items-center gap-2">
                        <Filter size={16} className="text-glacier-blue" /> 
                        {selectedReservation.serviceType === 'otros' 
                          ? selectedReservation.otherServiceType 
                          : (selectedReservation.serviceType === 'turismo' ? 'Turismo y excursiones' :
                             selectedReservation.serviceType === 'escolar' ? 'Viajes escolares' :
                             selectedReservation.serviceType === 'corporativo' ? 'Viajes corporativos' :
                             selectedReservation.serviceType === 'familiar' ? 'Viajes familiares' : 'N/A')}
                      </p>
                    </div>
                    <div className="space-y-1">
                      <p className="text-[10px] font-bold text-gray-400 uppercase tracking-widest">Precio</p>
                      <p className="font-bold flex items-center gap-2 text-green-600"><DollarSign size={16} /> {selectedReservation.price.toLocaleString()}</p>
                    </div>
                  </div>

                  <div className="space-y-1">
                    <p className="text-[10px] font-bold text-gray-400 uppercase tracking-widest">Destino</p>
                    <p className="text-sm flex items-center gap-2"><MapPin size={16} className="text-glacier-blue" /> {selectedReservation.destination || 'N/A'}</p>
                  </div>

                  <div className="space-y-1">
                    <p className="text-[10px] font-bold text-gray-400 uppercase tracking-widest">Notas</p>
                    <p className="text-sm bg-gray-50 p-3 rounded-xl italic">{selectedReservation.notes || 'Sin notas adicionales.'}</p>
                  </div>

                  <div className="flex gap-4 pt-4">
                    <button 
                      className="btn-secondary flex-1 flex items-center justify-center gap-2"
                      onClick={() => setIsEditing(true)}
                    >
                      <Edit2 size={18} /> Editar
                    </button>
                    <button 
                      className="bg-red-50 text-red-500 border border-red-100 px-4 py-2 rounded-xl font-medium flex-1 flex items-center justify-center gap-2 hover:bg-red-100 transition-all"
                      onClick={() => handleDeleteClick(selectedReservation.id, 'reservations')}
                    >
                      <Trash2 size={18} /> Eliminar
                    </button>
                  </div>
                </div>
              )}
            </motion.div>
          </div>
        )}
      </AnimatePresence>

      {/* Modal Confirmar Eliminación con Contraseña */}
      <AnimatePresence>
        {isDeleteModalOpen && (
          <div className="fixed inset-0 z-[60] flex items-center justify-center p-4 bg-black/50 backdrop-blur-sm">
            <motion.div 
              initial={{ opacity: 0, scale: 0.9 }}
              animate={{ opacity: 1, scale: 1 }}
              exit={{ opacity: 0, scale: 0.9 }}
              className="glass-card w-full max-w-md overflow-hidden"
            >
              <div className="p-6 bg-red-500 text-white flex items-center justify-between">
                <div className="flex items-center gap-3">
                  <Trash2 size={24} />
                  <h4 className="font-display font-bold text-xl">Confirmar Eliminación</h4>
                </div>
                <button onClick={() => setIsDeleteModalOpen(false)} className="p-2 hover:bg-white/20 rounded-lg transition-all">
                  <X size={24} />
                </button>
              </div>

              <div className="p-8 space-y-6">
                <div className="text-center space-y-2">
                  <p className="text-gray-600 font-medium">¿Estás seguro de que deseas eliminar este registro?</p>
                  <p className="text-sm text-gray-400">Esta acción no se puede deshacer.</p>
                </div>

                <div className="flex gap-4 pt-2">
                  <button 
                    onClick={confirmDelete}
                    className="bg-red-500 text-white px-6 py-3 rounded-xl font-bold flex-1 hover:bg-red-600 transition-all shadow-lg shadow-red-200"
                  >
                    Sí, Eliminar
                  </button>
                  <button 
                    type="button" 
                    onClick={() => setIsDeleteModalOpen(false)}
                    className="btn-secondary flex-1"
                  >
                    Cancelar
                  </button>
                </div>
              </div>
            </motion.div>
          </div>
        )}
      </AnimatePresence>

      {/* Day Selection Modal */}
      <AnimatePresence>
        {daySelection && (
          <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/50 backdrop-blur-sm">
            <motion.div 
              initial={{ opacity: 0, scale: 0.9 }}
              animate={{ opacity: 1, scale: 1 }}
              exit={{ opacity: 0, scale: 0.9 }}
              className="glass-card w-full max-w-md overflow-hidden"
            >
              <div className="p-6 bg-glacier-blue text-white flex items-center justify-between">
                <div className="flex items-center gap-3">
                  <CalendarIcon size={24} />
                  <div>
                    <h4 className="font-display font-bold text-lg">Seleccionar Unidad</h4>
                    <p className="text-xs opacity-80">{format(daySelection.day, "PPPP", { locale: es })}</p>
                  </div>
                </div>
                <button onClick={() => setDaySelection(null)} className="p-2 hover:bg-white/20 rounded-lg transition-all">
                  <X size={24} />
                </button>
              </div>

              <div className="p-6 space-y-3 max-h-[60vh] overflow-y-auto">
                <p className="text-sm text-gray-500 mb-2">Hay {daySelection.events.length} operaciones este día. Selecciona una para ver detalles:</p>
                {daySelection.events.map((event) => {
                  const isMaint = 'priority' in event;
                  return (
                    <button
                      key={event.id}
                      onClick={() => {
                        if (isMaint) {
                          setSelectedMaintenance(event as MaintenanceRecord);
                        } else {
                          setSelectedReservation(event as Reservation);
                        }
                        setDaySelection(null);
                      }}
                      className="w-full flex items-center gap-4 p-4 rounded-2xl bg-gray-50 hover:bg-white hover:shadow-md transition-all border border-transparent hover:border-glacier-blue/20 text-left group"
                    >
                      <div className={`w-10 h-10 rounded-xl flex items-center justify-center text-white ${getStatusColor(event.status, isMaint)}`}>
                        {isMaint ? <Wrench size={20} /> : <Car size={20} />}
                      </div>
                      <div className="flex-1 overflow-hidden">
                        <p className="font-bold text-sm truncate group-hover:text-glacier-blue transition-colors">{event.vehicleName}</p>
                        <p className="text-xs text-gray-500 truncate">
                          {'clientName' in event ? event.clientName : (event as MaintenanceRecord).type} • {isMaint ? 'Mantenimiento' : (event.status === 'confirmed' ? 'Reservado' : 'Por confirmar')}
                        </p>
                      </div>
                      <ChevronRight size={18} className="text-gray-300 group-hover:text-glacier-blue" />
                    </button>
                  );
                })}
              </div>
              <div className="p-4 bg-gray-50 border-t border-gray-100 flex justify-end">
                <button 
                  onClick={() => setDaySelection(null)}
                  className="px-6 py-2 text-sm font-bold text-gray-500 hover:bg-gray-200 rounded-xl transition-all"
                >
                  Cerrar
                </button>
              </div>
            </motion.div>
          </div>
        )}
      </AnimatePresence>
      {/* Maintenance Detail Modal */}
      <AnimatePresence>
        {selectedMaintenance && (
          <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/50 backdrop-blur-sm">
            <motion.div 
              initial={{ opacity: 0, scale: 0.9 }}
              animate={{ opacity: 1, scale: 1 }}
              exit={{ opacity: 0, scale: 0.9 }}
              className="glass-card w-full max-w-md overflow-hidden"
            >
              <div className="p-6 bg-red-500 text-white flex items-center justify-between">
                <div className="flex items-center gap-3">
                  <Wrench size={24} />
                  <div>
                    <h4 className="font-display font-bold text-lg">Mantenimiento</h4>
                    <p className="text-xs opacity-80">{selectedMaintenance.vehicleName}</p>
                  </div>
                </div>
                <button onClick={() => setSelectedMaintenance(null)} className="p-2 hover:bg-white/20 rounded-lg transition-all">
                  <X size={24} />
                </button>
              </div>

              <div className="p-8 space-y-6">
                <div className="grid grid-cols-2 gap-6">
                  <div className="space-y-1">
                    <p className="text-[10px] font-bold text-gray-400 uppercase tracking-widest">Tipo</p>
                    <p className="font-bold">{selectedMaintenance.type}</p>
                  </div>
                  <div className="space-y-1">
                    <p className="text-[10px] font-bold text-gray-400 uppercase tracking-widest">Estado</p>
                    <span className={`px-2 py-1 rounded-full text-[10px] font-bold text-white uppercase ${
                      selectedMaintenance.status === 'completed' ? 'bg-green-500' : 
                      selectedMaintenance.status === 'in-progress' ? 'bg-glacier-blue' : 
                      'bg-yellow-500'
                    }`}>
                      {selectedMaintenance.status === 'completed' ? 'Completado' : 
                       selectedMaintenance.status === 'in-progress' ? 'En Taller' : 
                       'Programado'}
                    </span>
                  </div>
                  <div className="space-y-1">
                    <p className="text-[10px] font-bold text-gray-400 uppercase tracking-widest">Desde</p>
                    <p className="font-bold">{selectedMaintenance.startDate} {selectedMaintenance.startTime}</p>
                  </div>
                  <div className="space-y-1">
                    <p className="text-[10px] font-bold text-gray-400 uppercase tracking-widest">Hasta</p>
                    <p className="font-bold">{selectedMaintenance.endDate} {selectedMaintenance.endTime}</p>
                  </div>
                  <div className="space-y-1">
                    <p className="text-[10px] font-bold text-gray-400 uppercase tracking-widest">Kilometraje</p>
                    <p className="font-bold">{selectedMaintenance.mileage.toLocaleString()} km</p>
                  </div>
                  <div className="space-y-1">
                    <p className="text-[10px] font-bold text-gray-400 uppercase tracking-widest">Costo</p>
                    <p className="font-bold text-green-600">${selectedMaintenance.cost.toLocaleString()}</p>
                  </div>
                </div>

                <div className="space-y-1">
                  <p className="text-[10px] font-bold text-gray-400 uppercase tracking-widest">Taller / Proveedor</p>
                  <p className="text-sm font-medium">{selectedMaintenance.provider || 'No especificado'}</p>
                </div>

                <div className="flex gap-4 pt-4">
                  <button 
                    className="btn-secondary flex-1"
                    onClick={() => {
                      // Redirect to maintenance module or just close
                      setSelectedMaintenance(null);
                      // In a real app we might use a router to go to /maintenance?id=...
                    }}
                  >
                    Cerrar
                  </button>
                  <button 
                    className="bg-red-50 text-red-500 border border-red-100 px-4 py-2 rounded-xl font-medium flex-1 hover:bg-red-100 transition-all flex items-center justify-center gap-2"
                    onClick={() => handleDeleteClick(selectedMaintenance.id, 'maintenance')}
                  >
                    <Trash2 size={18} /> Eliminar
                  </button>
                </div>
              </div>
            </motion.div>
          </div>
        )}
      </AnimatePresence>
    </div>
  );
};
