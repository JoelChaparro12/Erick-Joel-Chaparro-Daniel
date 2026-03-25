import React from 'react';
import { motion, AnimatePresence } from 'motion/react';
import { 
  Search, 
  Filter, 
  Plus, 
  MoreVertical,
  Fuel,
  Gauge,
  Calendar as CalendarIcon,
  Users,
  X,
  Loader2,
  Image as ImageIcon,
  Save,
  Trash2,
  Pencil
} from 'lucide-react';
import { db, handleFirestoreError, OperationType } from '../firebase';
import { collection, onSnapshot, query, orderBy, addDoc, deleteDoc, doc, updateDoc } from 'firebase/firestore';
import type { Vehicle, Reservation, MaintenanceRecord } from '../types';
import { isWithinInterval, parseISO, startOfDay, endOfDay } from 'date-fns';
import { useSettings } from '../SettingsContext';
import { syncToGoogleSheets } from '../services/googleSheetsService';

import { toast } from 'sonner';

export const FleetList = () => {
  const { t } = useSettings();
  const [vehicles, setVehicles] = React.useState<Vehicle[]>([]);
  const [reservations, setReservations] = React.useState<Reservation[]>([]);
  const [maintenanceRecords, setMaintenanceRecords] = React.useState<MaintenanceRecord[]>([]);
  const [loading, setLoading] = React.useState(true);
  const [isModalOpen, setIsModalOpen] = React.useState(false);
  const [isDeleteModalOpen, setIsDeleteModalOpen] = React.useState(false);
  const [isEditModalOpen, setIsEditModalOpen] = React.useState(false);
  const [vehicleToDelete, setVehicleToDelete] = React.useState<string | null>(null);
  const [vehicleToEdit, setVehicleToEdit] = React.useState<Vehicle | null>(null);
  const [activeMenu, setActiveMenu] = React.useState<string | null>(null);
  const [deletePassword, setDeletePassword] = React.useState('');
  const [passwordAction, setPasswordAction] = React.useState<'delete' | 'edit' | null>(null);
  const [selectedVehicle, setSelectedVehicle] = React.useState<Vehicle | null>(null);
  const [saving, setSaving] = React.useState(false);
  const [formData, setFormData] = React.useState({
    brand: '',
    model: '',
    year: new Date().getFullYear(),
    plate: '',
    passengerCapacity: 5,
    imageUrl: '',
    status: 'available' as Vehicle['status'],
    type: 'van' as Vehicle['type'],
    fuelType: 'gasoline' as Vehicle['fuelType'],
    mileage: 0,
    lastMaintenance: new Date().toISOString().split('T')[0],
    nextMaintenance: new Date().toISOString().split('T')[0],
    location: { lat: 19.4326, lng: -99.1332, address: 'CDMX' }
  });

  React.useEffect(() => {
    const qVehicles = query(collection(db, 'vehicles'), orderBy('brand'));
    const unsubscribeVehicles = onSnapshot(qVehicles, (snapshot) => {
      const list = snapshot.docs.map(doc => ({ id: doc.id, ...doc.data() } as Vehicle));
      setVehicles(list);
    }, (error) => {
      handleFirestoreError(error, OperationType.LIST, 'vehicles');
    });

    const qReservations = query(collection(db, 'reservations'));
    const unsubscribeReservations = onSnapshot(qReservations, (snapshot) => {
      const list = snapshot.docs.map(doc => ({ id: doc.id, ...doc.data() } as Reservation));
      setReservations(list);
    }, (error) => {
      handleFirestoreError(error, OperationType.LIST, 'reservations');
    });

    const qMaintenance = query(collection(db, 'maintenance'));
    const unsubscribeMaintenance = onSnapshot(qMaintenance, (snapshot) => {
      const list = snapshot.docs.map(doc => ({ id: doc.id, ...doc.data() } as MaintenanceRecord));
      setMaintenanceRecords(list);
      setLoading(false);
    }, (error) => {
      handleFirestoreError(error, OperationType.LIST, 'maintenance');
      setLoading(false);
    });

    return () => {
      unsubscribeVehicles();
      unsubscribeReservations();
      unsubscribeMaintenance();
    };
  }, []);

  const getDynamicStatus = (vehicleId: string): Vehicle['status'] => {
    const now = new Date();
    const today = startOfDay(now);

    // Check Maintenance first
    const activeMaintenance = maintenanceRecords.find(m => 
      m.vehicleId === vehicleId && 
      m.status !== 'completed' &&
      isWithinInterval(today, {
        start: startOfDay(parseISO(m.startDate)),
        end: endOfDay(parseISO(m.endDate))
      })
    );

    if (activeMaintenance) return 'maintenance';

    // Check Reservations
    const activeReservation = reservations.find(r => 
      r.vehicleId === vehicleId && 
      isWithinInterval(today, {
        start: startOfDay(parseISO(r.startDate)),
        end: endOfDay(parseISO(r.endDate))
      })
    );

    if (activeReservation) {
      return activeReservation.status === 'confirmed' ? 'in-use' : 'reserved';
    }

    return 'available';
  };

  const handleImageUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) {
      if (file.size > 700 * 1024) { // 700KB limit for Firestore base64 (safe for 1MB total doc size)
        toast.error('La imagen es demasiado grande. Por favor elige una de menos de 700KB.');
        return;
      }
      const reader = new FileReader();
      reader.onloadend = () => {
        setFormData(prev => ({ ...prev, imageUrl: reader.result as string }));
      };
      reader.readAsDataURL(file);
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    try {
      if (isEditModalOpen && vehicleToEdit) {
        console.log('Updating vehicle:', vehicleToEdit.id, formData);
        await updateDoc(doc(db, 'vehicles', vehicleToEdit.id), {
          ...formData
        });
        toast.success('Unidad actualizada con éxito.');
        setIsEditModalOpen(false);
        setVehicleToEdit(null);
      } else {
        console.log('Adding vehicle:', formData);
        await addDoc(collection(db, 'vehicles'), formData);
        toast.success('Unidad añadida con éxito.');
        setIsModalOpen(false);
      }
      
      // Sync to Google Sheets
      syncToGoogleSheets('vehicle', formData);
      
      setFormData({
        brand: '',
        model: '',
        year: new Date().getFullYear(),
        plate: '',
        passengerCapacity: 5,
        imageUrl: '',
        status: 'available',
        type: 'van',
        fuelType: 'gasoline',
        mileage: 0,
        lastMaintenance: new Date().toISOString().split('T')[0],
        nextMaintenance: new Date().toISOString().split('T')[0],
        location: { lat: 19.4326, lng: -99.1332, address: 'CDMX' }
      });
    } catch (error) {
      console.error('Error in handleSubmit:', error);
      toast.error('Error al guardar los cambios: ' + (error instanceof Error ? error.message : 'Error desconocido'));
      handleFirestoreError(error, isEditModalOpen ? OperationType.UPDATE : OperationType.CREATE, 'vehicles');
    } finally {
      setSaving(false);
    }
  };

  const handleDeleteClick = (id: string) => {
    setVehicleToDelete(id);
    setPasswordAction('delete');
    setIsDeleteModalOpen(true);
    setDeletePassword('');
  };

  const handleEditClick = (vehicle: Vehicle) => {
    setVehicleToEdit(vehicle);
    setPasswordAction('edit');
    setIsDeleteModalOpen(true);
    setDeletePassword('');
  };

  const handlePasswordSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (deletePassword !== 'RutaGO1212') {
      toast.error('Contraseña incorrecta. No tienes permiso para realizar esta acción.');
      return;
    }
    
    if (passwordAction === 'delete' && vehicleToDelete) {
      try {
        await deleteDoc(doc(db, 'vehicles', vehicleToDelete));
        setIsDeleteModalOpen(false);
        setVehicleToDelete(null);
        setPasswordAction(null);
      } catch (error) {
        handleFirestoreError(error, OperationType.DELETE, 'vehicles');
      }
    } else if (passwordAction === 'edit' && vehicleToEdit) {
      setFormData({
        brand: vehicleToEdit.brand,
        model: vehicleToEdit.model,
        year: vehicleToEdit.year,
        plate: vehicleToEdit.plate,
        passengerCapacity: vehicleToEdit.passengerCapacity,
        imageUrl: vehicleToEdit.imageUrl || '',
        status: vehicleToEdit.status,
        type: vehicleToEdit.type,
        fuelType: vehicleToEdit.fuelType,
        mileage: vehicleToEdit.mileage,
        lastMaintenance: vehicleToEdit.lastMaintenance,
        nextMaintenance: vehicleToEdit.nextMaintenance,
        location: vehicleToEdit.location
      });
      setIsDeleteModalOpen(false);
      setIsEditModalOpen(true);
      setPasswordAction(null);
    }
  };

  const getStatusColor = (status: string) => {
    switch (status) {
      case 'available': return 'bg-green-100 text-green-600';
      case 'in-use': return 'bg-blue-100 text-blue-600';
      case 'maintenance': return 'bg-red-100 text-red-600';
      case 'reserved': return 'bg-amber-100 text-amber-600';
      default: return 'bg-gray-100 text-gray-600';
    }
  };

  const getStatusLabel = (status: string) => {
    switch (status) {
      case 'available': return t('available');
      case 'in-use': return t('in_use');
      case 'maintenance': return t('maintenance');
      case 'reserved': return t('reserved');
      default: return status;
    }
  };

  if (loading) {
    return (
      <div className="p-8 flex items-center justify-center h-full">
        <Loader2 className="animate-spin text-glacier-blue" size={40} />
      </div>
    );
  }

  return (
    <div className="p-8 space-y-6">
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div className="flex items-center gap-4 flex-1">
          <div className="relative flex-1 max-w-md">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400" size={18} />
            <input 
              type="text" 
              placeholder={t('search_placeholder')} 
              className="w-full pl-10 pr-4 py-2 bg-white border border-gray-200 rounded-xl focus:ring-2 focus:ring-glacier-blue transition-all text-black"
            />
          </div>
          <button className="btn-secondary flex items-center gap-2">
            <Filter size={18} /> {t('filter')}
          </button>
        </div>
        <button 
          onClick={() => setIsModalOpen(true)}
          className="btn-primary flex items-center gap-2"
        >
          <Plus size={18} /> {t('add_new_unit')}
        </button>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-6">
        {vehicles.map((vehicle) => {
          const currentStatus = getDynamicStatus(vehicle.id);
          return (
            <motion.div 
              key={vehicle.id}
              initial={{ opacity: 0, scale: 0.95 }}
              animate={{ opacity: 1, scale: 1 }}
              className="glass-card overflow-hidden group"
            >
              <div className="aspect-video relative overflow-hidden">
                <img 
                  src={vehicle.imageUrl || 'https://picsum.photos/seed/vehicle/400/250'} 
                  alt={vehicle.model} 
                  className="w-full h-full object-cover transition-transform duration-500 group-hover:scale-110"
                  referrerPolicy="no-referrer"
                />
                <div className="absolute top-4 left-4">
                  <span className={`px-3 py-1 rounded-full text-[10px] font-bold uppercase tracking-wider shadow-lg ${getStatusColor(currentStatus)}`}>
                    {getStatusLabel(currentStatus)}
                  </span>
                </div>
              </div>
              
              <div className="p-6 space-y-4">
                <div className="flex items-start justify-between">
                  <div>
                    <h4 className="font-display font-bold text-lg">{vehicle.brand} {vehicle.model}</h4>
                    <p className="text-sm text-gray-400 font-mono">{vehicle.plate} • {vehicle.year}</p>
                  </div>
                  <div className="flex gap-2 relative">
                    <button 
                      onClick={() => setActiveMenu(activeMenu === vehicle.id ? null : vehicle.id)}
                      className="p-1 hover:bg-gray-100 rounded-lg transition-colors text-gray-400"
                    >
                      <MoreVertical size={20} />
                    </button>
                    
                    <AnimatePresence>
                      {activeMenu === vehicle.id && (
                        <>
                          <div 
                            className="fixed inset-0 z-10" 
                            onClick={() => setActiveMenu(null)}
                          />
                          <motion.div
                            initial={{ opacity: 0, y: -10, scale: 0.95 }}
                            animate={{ opacity: 1, y: 0, scale: 1 }}
                            exit={{ opacity: 0, y: -10, scale: 0.95 }}
                            className="absolute right-0 top-full mt-2 w-36 bg-white rounded-xl shadow-xl border border-gray-100 py-2 z-20 overflow-hidden"
                          >
                            <button
                              onClick={() => {
                                handleEditClick(vehicle);
                                setActiveMenu(null);
                              }}
                              className="w-full px-4 py-2 text-left text-sm font-bold text-gray-700 hover:bg-glacier-blue/5 flex items-center gap-2 transition-colors"
                            >
                              <Pencil size={16} className="text-glacier-blue" />
                              {t('edit')}
                            </button>
                            <button
                              onClick={() => {
                                handleDeleteClick(vehicle.id);
                                setActiveMenu(null);
                              }}
                              className="w-full px-4 py-2 text-left text-sm font-bold text-red-500 hover:bg-red-50 flex items-center gap-2 transition-colors"
                            >
                              <Trash2 size={16} />
                              {t('delete')}
                            </button>
                          </motion.div>
                        </>
                      )}
                    </AnimatePresence>
                  </div>
                </div>

                <div className="grid grid-cols-2 gap-4">
                  <div className="flex items-center gap-2 text-sm text-gray-600">
                    <Users size={16} className="text-glacier-blue" />
                    <span>{vehicle.passengerCapacity} {t('passengers')}</span>
                  </div>
                  <div className="flex items-center gap-2 text-sm text-gray-600">
                    <Gauge size={16} className="text-glacier-blue" />
                    <span>{vehicle.mileage.toLocaleString()} km</span>
                  </div>
                  <div className="flex items-center gap-2 text-sm text-gray-600">
                    <Fuel size={16} className="text-glacier-blue" />
                    <span className="capitalize">{vehicle.fuelType}</span>
                  </div>
                  <div className="flex items-center gap-2 text-sm text-gray-600">
                    <CalendarIcon size={16} className="text-glacier-blue" />
                    <span>Mant: {vehicle.nextMaintenance}</span>
                  </div>
                </div>

                <div className="pt-4 border-t border-gray-100 flex items-center justify-between">
                  <button 
                    onClick={() => setSelectedVehicle({ ...vehicle, status: currentStatus })}
                    className="text-glacier-blue text-sm font-bold hover:underline"
                  >
                    {t('details')}
                  </button>
                </div>
              </div>
            </motion.div>
          );
        })}
        {vehicles.length === 0 && (
          <div className="col-span-full py-20 text-center glass-card">
            <p className="text-gray-400 italic">No hay unidades registradas en la flota.</p>
          </div>
        )}
      </div>

      {/* Modal Añadir Unidad */}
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
                  <Plus size={24} />
                  <h4 className="font-display font-bold text-xl">Añadir Nueva Unidad</h4>
                </div>
                <button onClick={() => setIsModalOpen(false)} className="p-2 hover:bg-white/20 rounded-lg transition-all">
                  <X size={24} />
                </button>
              </div>

              <form onSubmit={handleSubmit} className="p-8 space-y-6">
                <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                  {/* Imagen */}
                  <div className="md:col-span-2 space-y-2">
                    <label className="text-sm font-bold text-gray-700 flex items-center gap-2">
                      <ImageIcon size={16} className="text-glacier-blue" /> Imagen del Vehículo
                    </label>
                    <div className="flex flex-col md:flex-row gap-4">
                      <div className="flex-1 space-y-2">
                        <input 
                          type="url"
                          value={formData.imageUrl}
                          onChange={(e) => setFormData({...formData, imageUrl: e.target.value})}
                          placeholder="URL de la imagen (opcional)"
                          className="w-full p-3 bg-gray-50 border border-gray-200 rounded-xl focus:ring-2 focus:ring-glacier-blue transition-all text-sm"
                        />
                        <div className="flex items-center gap-2">
                          <div className="h-px bg-gray-200 flex-1" />
                          <span className="text-[10px] font-bold text-gray-400 uppercase">o subir archivo</span>
                          <div className="h-px bg-gray-200 flex-1" />
                        </div>
                        <input 
                          type="file"
                          accept="image/png, image/jpeg"
                          onChange={handleImageUpload}
                          className="w-full text-xs text-gray-500 file:mr-4 file:py-2 file:px-4 file:rounded-full file:border-0 file:text-xs file:font-semibold file:bg-glacier-blue/10 file:text-glacier-blue hover:file:bg-glacier-blue/20 cursor-pointer"
                        />
                      </div>
                      {formData.imageUrl && (
                        <div className="w-32 h-20 rounded-xl overflow-hidden border border-gray-200 shrink-0">
                          <img src={formData.imageUrl} alt="Preview" className="w-full h-full object-cover" />
                        </div>
                      )}
                    </div>
                  </div>

                  {/* Marca */}
                  <div className="space-y-2">
                    <label className="text-sm font-bold text-gray-700">Marca (ej. Toyota)</label>
                    <input 
                      type="text"
                      required
                      value={formData.brand}
                      onChange={(e) => setFormData({...formData, brand: e.target.value})}
                      placeholder="Toyota"
                      className="w-full p-3 bg-gray-50 border border-gray-200 rounded-xl focus:ring-2 focus:ring-glacier-blue transition-all"
                    />
                  </div>

                  {/* Modelo */}
                  <div className="space-y-2">
                    <label className="text-sm font-bold text-gray-700">Modelo (ej. Sprinter)</label>
                    <input 
                      type="text"
                      required
                      value={formData.model}
                      onChange={(e) => setFormData({...formData, model: e.target.value})}
                      placeholder="Sprinter"
                      className="w-full p-3 bg-gray-50 border border-gray-200 rounded-xl focus:ring-2 focus:ring-glacier-blue transition-all"
                    />
                  </div>

                  {/* Año */}
                  <div className="space-y-2">
                    <label className="text-sm font-bold text-gray-700">Año (ej. 2024)</label>
                    <input 
                      type="number"
                      required
                      value={formData.year}
                      onChange={(e) => setFormData({...formData, year: parseInt(e.target.value)})}
                      placeholder="2024"
                      className="w-full p-3 bg-gray-50 border border-gray-200 rounded-xl focus:ring-2 focus:ring-glacier-blue transition-all"
                    />
                  </div>

                  {/* Placa */}
                  <div className="space-y-2">
                    <label className="text-sm font-bold text-gray-700">Placa/Matrícula (ej. ABC-1234)</label>
                    <input 
                      type="text"
                      required
                      value={formData.plate}
                      onChange={(e) => setFormData({...formData, plate: e.target.value})}
                      placeholder="ABC-1234"
                      className="w-full p-3 bg-gray-50 border border-gray-200 rounded-xl focus:ring-2 focus:ring-glacier-blue transition-all"
                    />
                  </div>

                  {/* Capacidad */}
                  <div className="space-y-2">
                    <label className="text-sm font-bold text-gray-700 flex items-center gap-2">
                      <Users size={16} className="text-glacier-blue" /> Capacidad de pasajeros
                    </label>
                    <input 
                      type="number"
                      required
                      value={formData.passengerCapacity}
                      onChange={(e) => setFormData({...formData, passengerCapacity: parseInt(e.target.value)})}
                      placeholder="15"
                      className="w-full p-3 bg-gray-50 border border-gray-200 rounded-xl focus:ring-2 focus:ring-glacier-blue transition-all"
                    />
                  </div>

                  {/* Tipo */}
                  <div className="space-y-2">
                    <label className="text-sm font-bold text-gray-700">Tipo de Vehículo</label>
                    <select 
                      value={formData.type}
                      onChange={(e) => setFormData({...formData, type: e.target.value as any})}
                      className="w-full p-3 bg-gray-50 border border-gray-200 rounded-xl focus:ring-2 focus:ring-glacier-blue transition-all"
                    >
                      <option value="van">Van / Camioneta</option>
                      <option value="suv">SUV</option>
                      <option value="sedan">Sedán</option>
                      <option value="truck">Camión</option>
                    </select>
                  </div>
                </div>

                <div className="flex gap-4 pt-6">
                  <button 
                    type="submit" 
                    disabled={saving}
                    className="btn-primary flex-1 py-4 flex items-center justify-center gap-2 text-lg"
                  >
                    {saving ? <Loader2 className="animate-spin" /> : <Save />}
                    {saving ? 'Guardando...' : 'Guardar Unidad'}
                  </button>
                  <button 
                    type="button" 
                    onClick={() => setIsModalOpen(false)}
                    className="btn-secondary flex-1 py-4"
                  >
                    Cancelar
                  </button>
                </div>
              </form>
            </motion.div>
          </div>
        )}
      </AnimatePresence>
      {/* Modal Detalles Unidad */}
      <AnimatePresence>
        {selectedVehicle && (
          <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/50 backdrop-blur-sm">
            <motion.div 
              initial={{ opacity: 0, scale: 0.9 }}
              animate={{ opacity: 1, scale: 1 }}
              exit={{ opacity: 0, scale: 0.9 }}
              className="glass-card w-full max-w-2xl overflow-hidden"
            >
              <div className="aspect-video relative overflow-hidden">
                <img 
                  src={selectedVehicle.imageUrl || 'https://picsum.photos/seed/vehicle/800/450'} 
                  alt={selectedVehicle.model} 
                  className="w-full h-full object-cover"
                  referrerPolicy="no-referrer"
                />
                <button 
                  onClick={() => setSelectedVehicle(null)}
                  className="absolute top-4 right-4 p-2 bg-black/50 text-white rounded-full hover:bg-black/70 transition-all"
                >
                  <X size={20} />
                </button>
                <div className="absolute bottom-4 left-4">
                  <span className={`px-3 py-1 rounded-full text-xs font-bold uppercase tracking-wider shadow-lg ${getStatusColor(selectedVehicle.status)}`}>
                    {getStatusLabel(selectedVehicle.status)}
                  </span>
                </div>
              </div>

              <div className="p-8 space-y-6">
                <div className="flex justify-between items-start">
                  <div>
                    <h3 className="font-display font-bold text-3xl">{selectedVehicle.brand} {selectedVehicle.model}</h3>
                    <p className="text-gray-400 font-mono text-lg">{selectedVehicle.plate} • {selectedVehicle.year}</p>
                  </div>
                  <div className="text-right">
                    <p className="text-xs font-bold text-gray-400 uppercase tracking-widest mb-1">Tipo</p>
                    <span className="px-3 py-1 bg-gray-100 rounded-lg text-sm font-bold capitalize">{selectedVehicle.type}</span>
                  </div>
                </div>

                <div className="grid grid-cols-2 md:grid-cols-4 gap-6">
                  <div className="space-y-1">
                    <p className="text-[10px] font-bold text-gray-400 uppercase tracking-widest">Capacidad</p>
                    <div className="flex items-center gap-2 font-bold">
                      <Users size={18} className="text-glacier-blue" />
                      <span>{selectedVehicle.passengerCapacity} Pasajeros</span>
                    </div>
                  </div>
                  <div className="space-y-1">
                    <p className="text-[10px] font-bold text-gray-400 uppercase tracking-widest">Kilometraje</p>
                    <div className="flex items-center gap-2 font-bold">
                      <Gauge size={18} className="text-glacier-blue" />
                      <span>{selectedVehicle.mileage.toLocaleString()} km</span>
                    </div>
                  </div>
                  <div className="space-y-1">
                    <p className="text-[10px] font-bold text-gray-400 uppercase tracking-widest">Combustible</p>
                    <div className="flex items-center gap-2 font-bold">
                      <Fuel size={18} className="text-glacier-blue" />
                      <span className="capitalize">{selectedVehicle.fuelType}</span>
                    </div>
                  </div>
                  <div className="space-y-1">
                    <p className="text-[10px] font-bold text-gray-400 uppercase tracking-widest">Próx. Mantenimiento</p>
                    <div className="flex items-center gap-2 font-bold">
                      <CalendarIcon size={18} className="text-glacier-blue" />
                      <span>{selectedVehicle.nextMaintenance}</span>
                    </div>
                  </div>
                </div>


                <div className="flex gap-4 pt-4">
                  <button 
                    onClick={() => setSelectedVehicle(null)}
                    className="btn-primary flex-1 py-3"
                  >
                    Cerrar Detalles
                  </button>
                </div>
              </div>
            </motion.div>
          </div>
        )}
      </AnimatePresence>
      {/* Modal Confirmar Acción con Contraseña */}
      <AnimatePresence>
        {isDeleteModalOpen && (
          <div className="fixed inset-0 z-[60] flex items-center justify-center p-4 bg-black/50 backdrop-blur-sm">
            <motion.div 
              initial={{ opacity: 0, scale: 0.9 }}
              animate={{ opacity: 1, scale: 1 }}
              exit={{ opacity: 0, scale: 0.9 }}
              className="glass-card w-full max-w-md overflow-hidden"
            >
              <div className={`p-6 ${passwordAction === 'delete' ? 'bg-red-500' : 'bg-glacier-blue'} text-white flex items-center justify-between`}>
                <div className="flex items-center gap-3">
                  {passwordAction === 'delete' ? <Trash2 size={24} /> : <Pencil size={24} />}
                  <h4 className="font-display font-bold text-xl">
                    {passwordAction === 'delete' ? 'Confirmar Eliminación' : 'Confirmar Edición'}
                  </h4>
                </div>
                <button onClick={() => setIsDeleteModalOpen(false)} className="p-2 hover:bg-white/20 rounded-lg transition-all">
                  <X size={24} />
                </button>
              </div>

              <form onSubmit={handlePasswordSubmit} className="p-8 space-y-6">
                <div className="text-center space-y-2">
                  <p className="text-gray-600">
                    {passwordAction === 'delete' 
                      ? 'Esta acción es irreversible. Por favor ingresa la contraseña de administrador para continuar.'
                      : 'Para editar los datos de la unidad, por favor ingresa la contraseña de administrador.'}
                  </p>
                </div>

                <div className="space-y-2">
                  <label className="text-sm font-bold text-gray-700">Contraseña de Seguridad</label>
                  <input 
                    type="password"
                    required
                    autoFocus
                    value={deletePassword}
                    onChange={(e) => setDeletePassword(e.target.value)}
                    placeholder="••••••••"
                    className={`w-full p-3 bg-gray-50 border border-gray-200 rounded-xl focus:ring-2 ${passwordAction === 'delete' ? 'focus:ring-red-500' : 'focus:ring-glacier-blue'} transition-all text-center text-lg tracking-widest`}
                  />
                </div>

                <div className="flex gap-4 pt-2">
                  <button 
                    type="submit"
                    className={`${passwordAction === 'delete' ? 'bg-red-500 hover:bg-red-600 shadow-red-200' : 'bg-glacier-blue hover:bg-glacier-blue/90 shadow-glacier-blue/20'} text-white px-6 py-3 rounded-xl font-bold flex-1 transition-all shadow-lg`}
                  >
                    {passwordAction === 'delete' ? 'Eliminar Unidad' : 'Continuar'}
                  </button>
                  <button 
                    type="button" 
                    onClick={() => setIsDeleteModalOpen(false)}
                    className="btn-secondary flex-1"
                  >
                    Cancelar
                  </button>
                </div>
              </form>
            </motion.div>
          </div>
        )}
      </AnimatePresence>

      {/* Modal Editar Unidad (Reusando el de Añadir) */}
      <AnimatePresence>
        {isEditModalOpen && (
          <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/50 backdrop-blur-sm">
            <motion.div 
              initial={{ opacity: 0, scale: 0.9 }}
              animate={{ opacity: 1, scale: 1 }}
              exit={{ opacity: 0, scale: 0.9 }}
              className="glass-card w-full max-w-2xl overflow-hidden"
            >
              <div className="p-6 bg-glacier-blue text-white flex items-center justify-between">
                <div className="flex items-center gap-3">
                  <Pencil size={24} />
                  <h4 className="font-display font-bold text-xl">Editar Unidad</h4>
                </div>
                <button onClick={() => setIsEditModalOpen(false)} className="p-2 hover:bg-white/20 rounded-lg transition-all">
                  <X size={24} />
                </button>
              </div>

              <form onSubmit={handleSubmit} className="p-8 space-y-6 max-h-[80vh] overflow-y-auto">
                <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                  {/* Reusar los mismos campos que el modal de añadir */}
                  <div className="space-y-2">
                    <label className="text-sm font-bold text-gray-700">Marca</label>
                    <input 
                      type="text" 
                      required
                      value={formData.brand}
                      onChange={(e) => setFormData(prev => ({ ...prev, brand: e.target.value }))}
                      placeholder="Ej: Toyota"
                      className="w-full p-3 bg-gray-50 border border-gray-200 rounded-xl focus:ring-2 focus:ring-glacier-blue transition-all"
                    />
                  </div>
                  <div className="space-y-2">
                    <label className="text-sm font-bold text-gray-700">Modelo</label>
                    <input 
                      type="text" 
                      required
                      value={formData.model}
                      onChange={(e) => setFormData(prev => ({ ...prev, model: e.target.value }))}
                      placeholder="Ej: Hiace"
                      className="w-full p-3 bg-gray-50 border border-gray-200 rounded-xl focus:ring-2 focus:ring-glacier-blue transition-all"
                    />
                  </div>
                  <div className="space-y-2">
                    <label className="text-sm font-bold text-gray-700">Año</label>
                    <input 
                      type="number" 
                      required
                      value={formData.year}
                      onChange={(e) => setFormData(prev => ({ ...prev, year: parseInt(e.target.value) }))}
                      className="w-full p-3 bg-gray-50 border border-gray-200 rounded-xl focus:ring-2 focus:ring-glacier-blue transition-all"
                    />
                  </div>
                  <div className="space-y-2">
                    <label className="text-sm font-bold text-gray-700">Placas</label>
                    <input 
                      type="text" 
                      required
                      value={formData.plate}
                      onChange={(e) => setFormData(prev => ({ ...prev, plate: e.target.value }))}
                      placeholder="Ej: ABC-1234"
                      className="w-full p-3 bg-gray-50 border border-gray-200 rounded-xl focus:ring-2 focus:ring-glacier-blue transition-all"
                    />
                  </div>
                  <div className="space-y-2">
                    <label className="text-sm font-bold text-gray-700">Capacidad (Pasajeros)</label>
                    <input 
                      type="number" 
                      required
                      value={formData.passengerCapacity}
                      onChange={(e) => setFormData(prev => ({ ...prev, passengerCapacity: parseInt(e.target.value) }))}
                      className="w-full p-3 bg-gray-50 border border-gray-200 rounded-xl focus:ring-2 focus:ring-glacier-blue transition-all"
                    />
                  </div>
                  <div className="space-y-2">
                    <label className="text-sm font-bold text-gray-700">Kilometraje</label>
                    <input 
                      type="number" 
                      required
                      value={formData.mileage}
                      onChange={(e) => setFormData(prev => ({ ...prev, mileage: parseInt(e.target.value) }))}
                      className="w-full p-3 bg-gray-50 border border-gray-200 rounded-xl focus:ring-2 focus:ring-glacier-blue transition-all"
                    />
                  </div>
                  <div className="space-y-2">
                    <label className="text-sm font-bold text-gray-700">Tipo de Unidad</label>
                    <select 
                      value={formData.type}
                      onChange={(e) => setFormData(prev => ({ ...prev, type: e.target.value as any }))}
                      className="w-full p-3 bg-gray-50 border border-gray-200 rounded-xl focus:ring-2 focus:ring-glacier-blue transition-all"
                    >
                      <option value="van">Van</option>
                      <option value="suv">SUV</option>
                      <option value="sedan">Sedán</option>
                      <option value="truck">Camión</option>
                    </select>
                  </div>
                  <div className="space-y-2">
                    <label className="text-sm font-bold text-gray-700">Combustible</label>
                    <select 
                      value={formData.fuelType}
                      onChange={(e) => setFormData(prev => ({ ...prev, fuelType: e.target.value as any }))}
                      className="w-full p-3 bg-gray-50 border border-gray-200 rounded-xl focus:ring-2 focus:ring-glacier-blue transition-all"
                    >
                      <option value="gasoline">Gasolina</option>
                      <option value="diesel">Diesel</option>
                      <option value="hybrid">Híbrido</option>
                      <option value="electric">Eléctrico</option>
                    </select>
                  </div>
                </div>

                <div className="space-y-4">
                  <label className="text-sm font-bold text-gray-700">Imagen de la Unidad</label>
                  <div className="flex items-center gap-4">
                    <div className="w-24 h-24 rounded-xl bg-gray-100 border-2 border-dashed border-gray-300 flex items-center justify-center overflow-hidden">
                      {formData.imageUrl ? (
                        <img src={formData.imageUrl} alt="Preview" className="w-full h-full object-cover" />
                      ) : (
                        <ImageIcon className="text-gray-400" size={32} />
                      )}
                    </div>
                    <label className="btn-secondary cursor-pointer">
                      <input type="file" className="hidden" accept="image/*" onChange={handleImageUpload} />
                      Cambiar Imagen
                    </label>
                  </div>
                </div>

                <div className="flex gap-4 pt-4">
                  <button 
                    type="submit" 
                    disabled={saving}
                    className="btn-primary flex-1 py-3 flex items-center justify-center gap-2"
                  >
                    {saving ? <Loader2 className="animate-spin" /> : <Save size={20} />}
                    Guardar Cambios
                  </button>
                  <button 
                    type="button" 
                    onClick={() => setIsEditModalOpen(false)}
                    className="btn-secondary flex-1"
                  >
                    Cancelar
                  </button>
                </div>
              </form>
            </motion.div>
          </div>
        )}
      </AnimatePresence>
    </div>
  );
};
