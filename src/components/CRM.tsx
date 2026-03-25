import React from 'react';
import { motion } from 'motion/react';
import { 
  Save, 
  Trash2, 
  Plus, 
  Car, 
  User, 
  Phone, 
  MapPin, 
  DollarSign, 
  Clock, 
  FileText,
  CheckCircle,
  AlertCircle,
  Wrench,
  Loader2,
  Filter,
  Calendar
} from 'lucide-react';
import { db, auth, handleFirestoreError, OperationType, createNotification } from '../firebase';
import { collection, addDoc, getDocs, query, orderBy, onSnapshot } from 'firebase/firestore';
import type { Vehicle, Reservation, MaintenanceRecord } from '../types';
import { toast } from 'sonner';
import { syncToGoogleSheets } from '../services/googleSheetsService';

export const CRM = () => {
  const [vehicles, setVehicles] = React.useState<Vehicle[]>([]);
  const [reservations, setReservations] = React.useState<Reservation[]>([]);
  const [maintenanceRecords, setMaintenanceRecords] = React.useState<MaintenanceRecord[]>([]);
  const [loading, setLoading] = React.useState(true);
  const [saving, setSaving] = React.useState(false);
  const [formData, setFormData] = React.useState({
    vehicleId: '',
    sellerName: '',
    clientName: '',
    clientPhone: '',
    startDate: '',
    endDate: '',
    deliveryTime: '',
    destination: '',
    price: '',
    status: 'pending' as 'pending' | 'confirmed',
    notes: '',
    estimatedReceptionTime: '',
    serviceType: 'turismo' as any,
    otherServiceType: ''
  });

  React.useEffect(() => {
    const fetchVehicles = async () => {
      try {
        const q = query(collection(db, 'vehicles'), orderBy('brand'));
        const snapshot = await getDocs(q);
        const list = snapshot.docs.map(doc => ({ id: doc.id, ...doc.data() } as Vehicle));
        setVehicles(list);
      } catch (error) {
        handleFirestoreError(error, OperationType.LIST, 'vehicles');
      }
    };

    const qRes = query(collection(db, 'reservations'), orderBy('createdAt', 'desc'));
    const unsubscribeRes = onSnapshot(qRes, (snapshot) => {
      const list = snapshot.docs.map(doc => ({ id: doc.id, ...doc.data() } as Reservation));
      setReservations(list);
    }, (error) => {
      handleFirestoreError(error, OperationType.LIST, 'reservations');
    });

    const qMaint = query(collection(db, 'maintenance'));
    const unsubscribeMaint = onSnapshot(qMaint, (snapshot) => {
      const list = snapshot.docs.map(doc => ({ id: doc.id, ...doc.data() } as MaintenanceRecord));
      setMaintenanceRecords(list);
      setLoading(false);
    }, (error) => {
      handleFirestoreError(error, OperationType.LIST, 'maintenance');
      setLoading(false);
    });

    fetchVehicles();
    return () => {
      unsubscribeRes();
      unsubscribeMaint();
    };
  }, []);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!formData.vehicleId || !formData.clientName || !formData.startDate || !formData.endDate) {
      toast.error('Por favor completa los campos obligatorios.');
      return;
    }

    // Overlap prevention logic
    const isOverlapping = (start1: string, end1: string, start2: string, end2: string) => {
      return start1 <= end2 && end1 >= start2;
    };

    const reservationOverlap = reservations.some(res => 
      res.vehicleId === formData.vehicleId && 
      isOverlapping(formData.startDate, formData.endDate, res.startDate, res.endDate)
    );

    const maintenanceOverlap = maintenanceRecords.some(m => 
      m.vehicleId === formData.vehicleId && 
      isOverlapping(formData.startDate, formData.endDate, m.startDate, m.endDate)
    );

    if (reservationOverlap) {
      toast.error('⚠️ Error: Esta unidad ya tiene una reservación confirmada o pendiente en las fechas seleccionadas.');
      return;
    }

    if (maintenanceOverlap) {
      toast.error('⚠️ Error: Esta unidad estará en mantenimiento durante las fechas seleccionadas.');
      return;
    }

    setSaving(true);
    try {
      const selectedVehicle = vehicles.find(v => v.id === formData.vehicleId);
      const reservationData = {
        ...formData,
        userId: auth.currentUser?.uid || 'anonymous',
        userName: auth.currentUser?.displayName || 'Anónimo',
        vehicleName: selectedVehicle ? `${selectedVehicle.brand} ${selectedVehicle.model}` : 'Vehículo Desconocido',
        price: parseFloat(formData.price) || 0,
        createdAt: new Date().toISOString()
      };

      console.log('Intentando guardar reservación:', reservationData);
      await addDoc(collection(db, 'reservations'), reservationData);
      
      // Sync to Google Sheets
      syncToGoogleSheets('reservation', reservationData);
      
      // Create notification
      if (formData.status === 'confirmed') {
        await createNotification(
          'Nueva Reservación Confirmada',
          `La unidad ${reservationData.vehicleName} ha sido reservada para ${formData.clientName}.`,
          'success'
        );
      } else if (formData.status === 'pending') {
        await createNotification(
          'Nuevo Apartado Pendiente',
          `Se ha apartado la unidad ${reservationData.vehicleName} para ${formData.clientName}.`,
          'info'
        );
      }

      // Reset form
      setFormData({
        vehicleId: '',
        sellerName: '',
        clientName: '',
        clientPhone: '',
        startDate: '',
        endDate: '',
        deliveryTime: '',
        estimatedReceptionTime: '',
        serviceType: 'turismo',
        otherServiceType: '',
        destination: '',
        price: '',
        status: 'pending',
        notes: ''
      });
      toast.success('Reservación registrada con éxito.');
      
      // Notification simulation
      if (formData.deliveryTime) {
        console.log(`Notificación programada para las ${formData.deliveryTime}`);
      }
    } catch (error) {
      console.error('Error al guardar reservación:', error);
      handleFirestoreError(error, OperationType.CREATE, 'reservations');
    } finally {
      setSaving(false);
    }
  };

  const handleChange = (e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement | HTMLTextAreaElement>) => {
    const { name, value } = e.target;
    setFormData(prev => ({ ...prev, [name]: value }));
  };

  if (loading) {
    return (
      <div className="p-8 flex items-center justify-center h-full">
        <Loader2 className="animate-spin text-glacier-blue" size={40} />
      </div>
    );
  }

  return (
    <div className="p-8 max-w-4xl mx-auto space-y-8">
      <div className="flex items-center justify-between">
        <div>
          <h3 className="font-display font-bold text-2xl">CRM de Reservaciones</h3>
          <p className="text-sm text-gray-500">Registra y gestiona las operaciones de RutaGO</p>
        </div>
      </div>

      <motion.form 
        initial={{ opacity: 0, y: 20 }}
        animate={{ opacity: 1, y: 0 }}
        onSubmit={handleSubmit}
        className="glass-card p-8 grid grid-cols-1 md:grid-cols-2 gap-6"
      >
        {/* Vehículo */}
        <div className="space-y-2">
          <label className="text-sm font-bold text-gray-700 flex items-center gap-2">
            <Car size={16} className="text-glacier-blue" /> Unidad a Utilizar *
          </label>
          <select 
            name="vehicleId"
            value={formData.vehicleId}
            onChange={handleChange}
            required
            className="w-full p-3 bg-gray-50 border border-gray-200 rounded-xl focus:ring-2 focus:ring-glacier-blue transition-all"
          >
            <option value="">Selecciona una unidad</option>
            {vehicles.length === 0 && <option value="" disabled>No hay unidades disponibles</option>}
            {vehicles.map(v => (
              <option key={v.id} value={v.id}>{v.brand} {v.model} ({v.plate})</option>
            ))}
          </select>
        </div>

        {/* Vendedor */}
        <div className="space-y-2">
          <label className="text-sm font-bold text-gray-700 flex items-center gap-2">
            <User size={16} className="text-glacier-blue" /> Nombre del Vendedor
          </label>
          <input 
            type="text"
            name="sellerName"
            value={formData.sellerName}
            onChange={handleChange}
            placeholder="Nombre del asesor"
            className="w-full p-3 bg-gray-50 border border-gray-200 rounded-xl focus:ring-2 focus:ring-glacier-blue transition-all"
          />
        </div>

        {/* Cliente */}
        <div className="space-y-2">
          <label className="text-sm font-bold text-gray-700 flex items-center gap-2">
            <User size={16} className="text-glacier-blue" /> Nombre del Cliente *
          </label>
          <input 
            type="text"
            name="clientName"
            value={formData.clientName}
            onChange={handleChange}
            required
            placeholder="Nombre completo"
            className="w-full p-3 bg-gray-50 border border-gray-200 rounded-xl focus:ring-2 focus:ring-glacier-blue transition-all"
          />
        </div>

        {/* Teléfono */}
        <div className="space-y-2">
          <label className="text-sm font-bold text-gray-700 flex items-center gap-2">
            <Phone size={16} className="text-glacier-blue" /> Teléfono del Cliente
          </label>
          <input 
            type="tel"
            name="clientPhone"
            value={formData.clientPhone}
            onChange={handleChange}
            placeholder="Ej: +52 55 1234 5678"
            className="w-full p-3 bg-gray-50 border border-gray-200 rounded-xl focus:ring-2 focus:ring-glacier-blue transition-all"
          />
        </div>

        {/* Fechas */}
        <div className="space-y-2">
          <label className="text-sm font-bold text-gray-700 flex items-center gap-2">
            <Clock size={16} className="text-glacier-blue" /> Fecha de Inicio *
          </label>
          <input 
            type="date"
            name="startDate"
            value={formData.startDate}
            onChange={handleChange}
            required
            className="w-full p-3 bg-gray-50 border border-gray-200 rounded-xl focus:ring-2 focus:ring-glacier-blue transition-all"
          />
        </div>

        <div className="space-y-2">
          <label className="text-sm font-bold text-gray-700 flex items-center gap-2">
            <Clock size={16} className="text-glacier-blue" /> Fecha de Fin *
          </label>
          <input 
            type="date"
            name="endDate"
            value={formData.endDate}
            onChange={handleChange}
            required
            className="w-full p-3 bg-gray-50 border border-gray-200 rounded-xl focus:ring-2 focus:ring-glacier-blue transition-all"
          />
        </div>

        {/* Hora de entrega */}
        <div className="space-y-2">
          <label className="text-sm font-bold text-gray-700 flex items-center gap-2">
            <Clock size={16} className="text-glacier-blue" /> Hora de Entrega
          </label>
          <input 
            type="time"
            name="deliveryTime"
            value={formData.deliveryTime}
            onChange={handleChange}
            className="w-full p-3 bg-gray-50 border border-gray-200 rounded-xl focus:ring-2 focus:ring-glacier-blue transition-all"
          />
        </div>

        {/* Hora estimada de recepción */}
        <div className="space-y-2">
          <label className="text-sm font-bold text-gray-700 flex items-center gap-2">
            <Clock size={16} className="text-glacier-blue" /> Hora Estimada de Recepción
          </label>
          <input 
            type="time"
            name="estimatedReceptionTime"
            value={formData.estimatedReceptionTime}
            onChange={handleChange}
            className="w-full p-3 bg-gray-50 border border-gray-200 rounded-xl focus:ring-2 focus:ring-glacier-blue transition-all"
          />
        </div>

        {/* Tipo de Servicio */}
        <div className="space-y-2">
          <label className="text-sm font-bold text-gray-700 flex items-center gap-2">
            <Filter size={16} className="text-glacier-blue" /> Tipo de Servicio
          </label>
          <select 
            name="serviceType"
            value={formData.serviceType}
            onChange={handleChange}
            className="w-full p-3 bg-gray-50 border border-gray-200 rounded-xl focus:ring-2 focus:ring-glacier-blue transition-all"
          >
            <option value="turismo">Turismo y excursiones</option>
            <option value="escolar">Viajes escolares</option>
            <option value="corporativo">Viajes corporativos</option>
            <option value="familiar">Viajes familiares</option>
            <option value="otros">Otros</option>
          </select>
        </div>

        {formData.serviceType === 'otros' && (
          <div className="space-y-2">
            <label className="text-sm font-bold text-gray-700">Especifique el tipo de servicio</label>
            <input 
              type="text"
              name="otherServiceType"
              value={formData.otherServiceType}
              onChange={handleChange}
              placeholder="Ej: Traslado privado"
              className="w-full p-3 bg-gray-50 border border-gray-200 rounded-xl focus:ring-2 focus:ring-glacier-blue transition-all"
            />
          </div>
        )}

        {/* Destino */}
        <div className="space-y-2">
          <label className="text-sm font-bold text-gray-700 flex items-center gap-2">
            <MapPin size={16} className="text-glacier-blue" /> Destino
          </label>
          <input 
            type="text"
            name="destination"
            value={formData.destination}
            onChange={handleChange}
            placeholder="Ciudad o lugar de destino"
            className="w-full p-3 bg-gray-50 border border-gray-200 rounded-xl focus:ring-2 focus:ring-glacier-blue transition-all"
          />
        </div>

        {/* Precio */}
        <div className="space-y-2">
          <label className="text-sm font-bold text-gray-700 flex items-center gap-2">
            <DollarSign size={16} className="text-glacier-blue" /> Precio Acordado
          </label>
          <input 
            type="number"
            name="price"
            value={formData.price}
            onChange={handleChange}
            placeholder="0.00"
            className="w-full p-3 bg-gray-50 border border-gray-200 rounded-xl focus:ring-2 focus:ring-glacier-blue transition-all"
          />
        </div>

        {/* Estado */}
        <div className="space-y-2">
          <label className="text-sm font-bold text-gray-700 flex items-center gap-2">
            <AlertCircle size={16} className="text-glacier-blue" /> Estado de Operación
          </label>
          <select 
            name="status"
            value={formData.status}
            onChange={handleChange}
            className="w-full p-3 bg-gray-50 border border-gray-200 rounded-xl focus:ring-2 focus:ring-glacier-blue transition-all"
          >
            <option value="confirmed">Reservado (Confirmado - Verde)</option>
            <option value="pending">Por confirmar (Apartado - Amarillo)</option>
          </select>
        </div>

        {/* Notas */}
        <div className="md:col-span-2 space-y-2">
          <label className="text-sm font-bold text-gray-700 flex items-center gap-2">
            <FileText size={16} className="text-glacier-blue" /> Notas Adicionales
          </label>
          <textarea 
            name="notes"
            value={formData.notes}
            onChange={handleChange}
            placeholder="Detalles adicionales de la reservación..."
            className="w-full h-24 p-4 bg-gray-50 border border-gray-200 rounded-xl focus:ring-2 focus:ring-glacier-blue transition-all text-sm"
          />
        </div>

        <div className="md:col-span-2 pt-4">
          <button 
            type="submit"
            disabled={saving}
            className="btn-primary w-full py-4 flex items-center justify-center gap-2 text-lg"
          >
            {saving ? <Loader2 className="animate-spin" /> : <Save />}
            {saving ? 'Guardando...' : 'Registrar Reservación'}
          </button>
        </div>
      </motion.form>

      {/* Visual Indicator of Colors */}
      <div className="flex flex-wrap gap-4 justify-center">
        <div className="flex items-center gap-2 px-3 py-1 bg-green-100 text-green-700 rounded-full text-xs font-bold">
          <CheckCircle size={14} /> RESERVADO
        </div>
        <div className="flex items-center gap-2 px-3 py-1 bg-yellow-100 text-yellow-700 rounded-full text-xs font-bold">
          <AlertCircle size={14} /> POR CONFIRMAR
        </div>
      </div>

      {/* Listado de Operaciones */}
      <div className="space-y-4">
        <h4 className="font-display font-bold text-xl">Listado de Operaciones</h4>
        <div className="glass-card overflow-hidden overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="bg-gray-50 border-bottom border-gray-100">
                <th className="p-4 text-[10px] font-bold text-gray-400 uppercase tracking-widest">Unidad</th>
                <th className="p-4 text-[10px] font-bold text-gray-400 uppercase tracking-widest">Cliente</th>
                <th className="p-4 text-[10px] font-bold text-gray-400 uppercase tracking-widest">Fechas</th>
                <th className="p-4 text-[10px] font-bold text-gray-400 uppercase tracking-widest">Precio</th>
                <th className="p-4 text-[10px] font-bold text-gray-400 uppercase tracking-widest">Estado</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-gray-100">
              {reservations.map((res) => (
                <tr key={res.id} className="hover:bg-gray-50 transition-all">
                  <td className="p-4">
                    <div className="flex items-center gap-2">
                      <div className={`w-2 h-2 rounded-full ${res.status === 'confirmed' ? 'bg-green-500' : 'bg-yellow-500'}`} />
                      <span className="font-bold text-sm">{res.vehicleName}</span>
                    </div>
                  </td>
                  <td className="p-4">
                    <div className="flex flex-col">
                      <span className="font-medium text-sm">{res.clientName}</span>
                      <span className="text-xs text-gray-400">{res.clientPhone}</span>
                    </div>
                  </td>
                  <td className="p-4">
                    <div className="flex flex-col text-xs">
                      <span className="font-medium">{res.startDate}</span>
                      <span className="text-gray-400">al {res.endDate}</span>
                    </div>
                  </td>
                  <td className="p-4">
                    <span className="font-bold text-sm text-green-600">${res.price.toLocaleString()}</span>
                  </td>
                  <td className="p-4">
                    <span className={`px-2 py-1 rounded-full text-[10px] font-bold text-white uppercase ${
                      res.status === 'confirmed' ? 'bg-green-500' : 'bg-yellow-500'
                    }`}>
                      {res.status === 'confirmed' ? 'Reservado' : 'Por confirmar'}
                    </span>
                  </td>
                </tr>
              ))}
              {reservations.length === 0 && (
                <tr>
                  <td colSpan={5} className="p-8 text-center text-gray-400 text-sm italic">
                    No hay reservaciones registradas.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
};
