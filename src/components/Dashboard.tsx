import React from 'react';
import { 
  TrendingUp, 
  TrendingDown,
  Users, 
  Car, 
  AlertCircle,
  MapPin,
  Clock,
  Loader2,
  Calendar,
  Wrench,
  X,
  Eye,
  History,
  ChevronRight,
  DollarSign,
  Truck,
  ArrowUp,
  ArrowDown
} from 'lucide-react';
import { db, handleFirestoreError, OperationType } from '../firebase';
import { collection, query, orderBy, onSnapshot } from 'firebase/firestore';
import { format, isAfter, parseISO, startOfMonth, endOfMonth, isBefore } from 'date-fns';
import { es } from 'date-fns/locale';
import type { Vehicle, Reservation, MaintenanceRecord } from '../types';
import { AnimatePresence, motion } from 'motion/react';

import { useSettings } from '../SettingsContext';

const StatCard = ({ title, value, icon: Icon, color }: any) => (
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
      <h3 className="text-2xl font-bold mt-1 text-black">{value}</h3>
    </div>
  </motion.div>
);

const DetailModal = ({ item, onClose }: { item: any, onClose: () => void }) => {
  const isMaint = 'priority' in item;
  const { t } = useSettings();

  return (
    <div className="fixed inset-0 z-[100] flex items-center justify-center p-4 bg-black/50 backdrop-blur-sm">
      <motion.div 
        initial={{ opacity: 0, scale: 0.9 }}
        animate={{ opacity: 1, scale: 1 }}
        exit={{ opacity: 0, scale: 0.9 }}
        className="bg-white dark:bg-gray-900 rounded-3xl p-8 max-w-2xl w-full shadow-2xl relative overflow-hidden max-h-[90vh] flex flex-col"
      >
        <div className={`absolute top-0 left-0 w-full h-2 ${isMaint ? 'bg-orange-500' : 'bg-glacier-blue'}`} />
        <button 
          onClick={onClose}
          className="absolute top-4 right-4 p-2 hover:bg-gray-100 dark:hover:bg-white/10 rounded-full transition-colors"
        >
          <X size={20} />
        </button>

        <div className="flex items-center gap-4 mb-8">
          <div className={`p-4 rounded-2xl ${isMaint ? 'bg-orange-100 text-orange-600' : 'bg-blue-100 text-blue-600'}`}>
            {isMaint ? <Wrench size={32} /> : <Calendar size={32} />}
          </div>
          <div>
            <h3 className="text-2xl font-bold text-black dark:text-white">
              {isMaint ? 'Detalles de Mantenimiento' : 'Detalles de Reservación'}
            </h3>
            <p className="text-gray-500">{item.vehicleName}</p>
          </div>
        </div>

        <div className="flex-1 overflow-y-auto pr-2">
          <div className="grid grid-cols-1 md:grid-cols-2 gap-x-8 gap-y-6">
            <div className="space-y-1">
              <p className="text-[10px] font-bold text-gray-400 uppercase tracking-widest flex items-center gap-1">
                <Car size={10} /> Vehículo
              </p>
              <p className="font-semibold text-black dark:text-white">{item.vehicleName}</p>
            </div>

            {isMaint ? (
              <>
                <div className="space-y-1">
                  <p className="text-[10px] font-bold text-gray-400 uppercase tracking-widest flex items-center gap-1">
                    <Wrench size={10} /> Tipo de Mantenimiento
                  </p>
                  <p className="font-semibold text-black dark:text-white">{item.type}</p>
                </div>
                <div className="space-y-1">
                  <p className="text-[10px] font-bold text-gray-400 uppercase tracking-widest flex items-center gap-1">
                    <Calendar size={10} /> Fecha Inicio
                  </p>
                  <p className="font-semibold text-black dark:text-white">{item.startDate} {item.startTime || ''}</p>
                </div>
                <div className="space-y-1">
                  <p className="text-[10px] font-bold text-gray-400 uppercase tracking-widest flex items-center gap-1">
                    <Calendar size={10} /> Fecha Fin
                  </p>
                  <p className="font-semibold text-black dark:text-white">{item.endDate} {item.endTime || ''}</p>
                </div>
                <div className="space-y-1">
                  <p className="text-[10px] font-bold text-gray-400 uppercase tracking-widest flex items-center gap-1">
                    <TrendingUp size={10} /> Kilometraje
                  </p>
                  <p className="font-semibold text-black dark:text-white">{item.mileage?.toLocaleString()} km</p>
                </div>
                <div className="space-y-1">
                  <p className="text-[10px] font-bold text-gray-400 uppercase tracking-widest flex items-center gap-1">
                    <DollarSign size={10} /> Costo
                  </p>
                  <p className="font-semibold text-green-600">${item.cost?.toLocaleString()}</p>
                </div>
                <div className="space-y-1">
                  <p className="text-[10px] font-bold text-gray-400 uppercase tracking-widest flex items-center gap-1">
                    <Users size={10} /> Proveedor
                  </p>
                  <p className="font-semibold text-black dark:text-white">{item.provider}</p>
                </div>
                <div className="space-y-1">
                  <p className="text-[10px] font-bold text-gray-400 uppercase tracking-widest flex items-center gap-1">
                    <AlertCircle size={10} /> Prioridad
                  </p>
                  <span className={`px-2 py-0.5 rounded text-[10px] font-bold uppercase ${
                    item.priority === 'high' ? 'bg-red-100 text-red-600' : 
                    item.priority === 'medium' ? 'bg-orange-100 text-orange-600' : 
                    'bg-blue-100 text-blue-600'
                  }`}>
                    {item.priority}
                  </span>
                </div>
              </>
            ) : (
              <>
                <div className="space-y-1">
                  <p className="text-[10px] font-bold text-gray-400 uppercase tracking-widest flex items-center gap-1">
                    <Users size={10} /> Cliente
                  </p>
                  <p className="font-semibold text-black dark:text-white">{item.clientName}</p>
                </div>
                <div className="space-y-1">
                  <p className="text-[10px] font-bold text-gray-400 uppercase tracking-widest flex items-center gap-1">
                    <Users size={10} /> Vendedor
                  </p>
                  <p className="font-semibold text-black dark:text-white">{item.sellerName || 'N/A'}</p>
                </div>
                <div className="space-y-1">
                  <p className="text-[10px] font-bold text-gray-400 uppercase tracking-widest flex items-center gap-1">
                    <Calendar size={10} /> Fecha Inicio
                  </p>
                  <p className="font-semibold text-black dark:text-white">{item.startDate} {item.deliveryTime || ''}</p>
                </div>
                <div className="space-y-1">
                  <p className="text-[10px] font-bold text-gray-400 uppercase tracking-widest flex items-center gap-1">
                    <Calendar size={10} /> Fecha Fin
                  </p>
                  <p className="font-semibold text-black dark:text-white">{item.endDate} {item.estimatedReceptionTime || ''}</p>
                </div>
                <div className="space-y-1">
                  <p className="text-[10px] font-bold text-gray-400 uppercase tracking-widest flex items-center gap-1">
                    <MapPin size={10} /> Destino
                  </p>
                  <p className="font-semibold text-black dark:text-white">{item.destination || 'N/A'}</p>
                </div>
                <div className="space-y-1">
                  <p className="text-[10px] font-bold text-gray-400 uppercase tracking-widest flex items-center gap-1">
                    <DollarSign size={10} /> Precio
                  </p>
                  <p className="font-semibold text-green-600">${item.price?.toLocaleString()}</p>
                </div>
                <div className="space-y-1">
                  <p className="text-[10px] font-bold text-gray-400 uppercase tracking-widest flex items-center gap-1">
                    <Car size={10} /> Tipo de Servicio
                  </p>
                  <p className="font-semibold text-black dark:text-white capitalize">{item.serviceType || 'N/A'}</p>
                </div>
              </>
            )}
            <div className="col-span-1 md:col-span-2 space-y-1">
              <p className="text-[10px] font-bold text-gray-400 uppercase tracking-widest flex items-center gap-1">
                <Clock size={10} /> Estado
              </p>
              <span className={`px-3 py-1 rounded-full text-xs font-bold uppercase tracking-wider ${
                item.status === 'confirmed' || item.status === 'completed' 
                  ? 'bg-green-100 text-green-600' 
                  : item.status === 'in-progress'
                  ? 'bg-blue-100 text-blue-600'
                  : 'bg-yellow-100 text-yellow-600'
              }`}>
                {item.status}
              </span>
            </div>
            {item.notes && (
              <div className="col-span-1 md:col-span-2 space-y-1">
                <p className="text-[10px] font-bold text-gray-400 uppercase tracking-widest flex items-center gap-1">
                  Notas
                </p>
                <p className="text-sm text-gray-600 dark:text-gray-400 bg-gray-50 dark:bg-white/5 p-3 rounded-xl border border-gray-100 dark:border-white/10">
                  {item.notes}
                </p>
              </div>
            )}
          </div>
        </div>

        <button 
          onClick={onClose}
          className="w-full btn-primary mt-8 py-4 shrink-0"
        >
          Cerrar
        </button>
      </motion.div>
    </div>
  );
};

export const Dashboard = () => {
  const [vehicles, setVehicles] = React.useState<Vehicle[]>([]);
  const [reservations, setReservations] = React.useState<Reservation[]>([]);
  const [maintenanceRecords, setMaintenanceRecords] = React.useState<MaintenanceRecord[]>([]);
  const [loading, setLoading] = React.useState(true);
  const [selectedItem, setSelectedItem] = React.useState<any>(null);
  const [isHistoryOpen, setIsHistoryOpen] = React.useState(false);
  const [isUpcomingOpen, setIsUpcomingOpen] = React.useState(false);
  const { t } = useSettings();

  React.useEffect(() => {
    const qVehicles = query(collection(db, 'vehicles'));
    const qReservations = query(collection(db, 'reservations'), orderBy('createdAt', 'desc'));
    const qMaintenance = query(collection(db, 'maintenance'), orderBy('createdAt', 'desc'));

    const unsubscribeVehicles = onSnapshot(qVehicles, (snapshot) => {
      setVehicles(snapshot.docs.map(doc => ({ id: doc.id, ...doc.data() } as Vehicle)));
    });

    const unsubscribeReservations = onSnapshot(qReservations, (snapshot) => {
      setReservations(snapshot.docs.map(doc => ({ id: doc.id, ...doc.data() } as Reservation)));
      setLoading(false);
    }, (error) => {
      handleFirestoreError(error, OperationType.LIST, 'reservations');
      setLoading(false);
    });

    const unsubscribeMaintenance = onSnapshot(qMaintenance, (snapshot) => {
      setMaintenanceRecords(snapshot.docs.map(doc => ({ id: doc.id, ...doc.data() } as MaintenanceRecord)));
    }, (error) => {
      handleFirestoreError(error, OperationType.LIST, 'maintenance');
    });

    return () => {
      unsubscribeVehicles();
      unsubscribeReservations();
      unsubscribeMaintenance();
    };
  }, []);

  const currentMonthReservations = reservations.filter(res => {
    try {
      const date = parseISO(res.startDate);
      return date >= startOfMonth(new Date()) && date <= endOfMonth(new Date());
    } catch (e) {
      return false;
    }
  });

  const monthlyRevenue = currentMonthReservations.reduce((acc, res) => acc + (res.price || 0), 0);
  
  const currentMonthMaintenance = maintenanceRecords.filter(rec => {
    try {
      const date = parseISO(rec.startDate);
      return date >= startOfMonth(new Date()) && date <= endOfMonth(new Date());
    } catch (e) {
      return false;
    }
  });
  
  const monthlyMaintenanceExpenses = currentMonthMaintenance.reduce((acc, rec) => acc + (rec.cost || 0), 0);

  const allUpcoming = [
    ...reservations.filter(res => {
      try {
        return isAfter(parseISO(res.startDate), new Date()) && res.status === 'confirmed';
      } catch (e) {
        return false;
      }
    }).map(res => ({ ...res, type: 'reservation' })),
    ...maintenanceRecords.filter(rec => {
      try {
        return isAfter(parseISO(rec.startDate), new Date()) && rec.status === 'scheduled';
      } catch (e) {
        return false;
      }
    }).map(rec => ({ ...rec, type: 'maintenance' }))
  ].sort((a, b) => parseISO(a.startDate).getTime() - parseISO(b.startDate).getTime());

  const upcomingDeliveries = allUpcoming.slice(0, 5);

  const allActivity = [
    ...reservations.map(res => ({ ...res, type: 'reservation' })),
    ...maintenanceRecords.map(rec => ({ ...rec, type: 'maintenance' }))
  ].sort((a, b) => {
    const dateA = a.createdAt ? parseISO(a.createdAt).getTime() : 0;
    const dateB = b.createdAt ? parseISO(b.createdAt).getTime() : 0;
    return dateB - dateA;
  });

  const recentActivity = allActivity.slice(0, 5);

  const stats = [
    { title: t('vehicles_in_fleet'), value: vehicles.length.toString(), icon: Car, color: 'bg-glacier-blue' },
    { title: t('monthly_reservations'), value: currentMonthReservations.length.toString(), icon: Calendar, color: 'bg-purple-500' },
    { 
      title: t('monthly_revenue'), 
      value: `$${monthlyRevenue.toLocaleString()}`, 
      icon: () => (
        <div className="relative">
          <DollarSign size={24} />
          <ArrowUp size={14} className="absolute -top-1 -right-1 text-white bg-green-600 rounded-full p-0.5" />
        </div>
      ), 
      color: 'bg-green-500' 
    },
    { 
      title: 'Gastos de Mantenimiento', 
      value: `$${monthlyMaintenanceExpenses.toLocaleString()}`, 
      icon: () => (
        <div className="relative">
          <DollarSign size={24} />
          <ArrowDown size={14} className="absolute -top-1 -right-1 text-white bg-red-600 rounded-full p-0.5" />
        </div>
      ), 
      color: 'bg-red-500' 
    },
  ];

  if (loading) {
    return (
      <div className="p-8 flex items-center justify-center h-full">
        <Loader2 className="animate-spin text-glacier-blue" size={40} />
      </div>
    );
  }

  return (
    <div className="p-8 space-y-8">
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6">
        {stats.map((stat, i) => (
          <StatCard key={i} {...stat} />
        ))}
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
        <div className="lg:col-span-2 glass-card p-8">
          <div className="flex items-center justify-between mb-6">
            <div className="flex items-center gap-2">
              <Clock className="text-glacier-blue" size={20} />
              <h3 className="font-display font-bold text-lg text-black dark:text-white">{t('upcoming_deliveries')}</h3>
            </div>
            <button 
              onClick={() => setIsUpcomingOpen(true)}
              className="text-glacier-blue text-sm font-semibold hover:underline"
            >
              {t('view_all')}
            </button>
          </div>
          <div className="space-y-4">
            {upcomingDeliveries.map((item) => (
              <div 
                key={item.id} 
                onClick={() => setSelectedItem(item)}
                className="flex items-center gap-4 p-4 rounded-2xl bg-gray-50 dark:bg-white/10 hover:bg-white dark:hover:bg-white/20 hover:shadow-md transition-all border border-transparent hover:border-glacier-blue/20 cursor-pointer"
              >
                <div className={`w-12 h-12 rounded-xl flex items-center justify-center ${
                  item.type === 'maintenance' ? 'bg-orange-100 text-orange-600' : 'bg-green-100 text-green-600'
                }`}>
                  {item.type === 'maintenance' ? <Wrench size={24} /> : <Clock size={24} />}
                </div>
                <div className="flex-1">
                  <p className="font-bold text-sm text-black dark:text-white">
                    {item.vehicleName} - {'clientName' in item ? item.clientName : item.type}
                  </p>
                  <p className="text-xs text-gray-500 flex items-center gap-1">
                    <MapPin size={12} /> {(item as any).destination || (item as any).provider || 'Sin detalles'}
                  </p>
                </div>
                <div className="text-right">
                  <p className="font-bold text-sm text-glacier-blue">{item.startDate}</p>
                  <p className="text-[10px] font-bold text-gray-400 uppercase tracking-widest">
                    {(item as any).deliveryTime || (item as any).startTime || '00:00'}
                  </p>
                </div>
              </div>
            ))}
            {upcomingDeliveries.length === 0 && (
              <div className="py-12 text-center text-gray-400 italic">
                {t('no_upcoming_deliveries')}
              </div>
            )}
          </div>
        </div>

        <div className="glass-card p-8">
          <div className="flex items-center gap-2 mb-6">
            <History className="text-glacier-blue" size={20} />
            <h3 className="font-display font-bold text-lg text-black dark:text-white">{t('recent_activity')}</h3>
          </div>
          <div className="space-y-6">
            {recentActivity.map((activity) => (
              <div 
                key={activity.id} 
                onClick={() => setSelectedItem(activity)}
                className="flex gap-4 cursor-pointer group"
              >
                <div className={`w-10 h-10 rounded-full flex items-center justify-center shrink-0 transition-colors ${
                  activity.type === 'maintenance' ? 'bg-orange-50 group-hover:bg-orange-100' : 'bg-blue-50 group-hover:bg-blue-100'
                }`}>
                  {activity.type === 'maintenance' ? (
                    <Wrench size={18} className="text-orange-500" />
                  ) : (
                    <Calendar size={18} className="text-blue-500" />
                  )}
                </div>
                <div className="flex-1">
                  <p className="text-sm font-semibold text-black dark:text-white">
                    {'clientName' in activity ? activity.clientName : activity.provider}
                  </p>
                  <p className="text-xs text-gray-500">
                    {activity.type === 'maintenance' ? 'Mantenimiento de' : (activity.status === 'confirmed' ? 'Reservó' : 'Apartó')} {activity.vehicleName}
                  </p>
                  <span className="text-[10px] text-gray-400 uppercase tracking-wider font-bold">
                    {activity.createdAt ? format(parseISO(activity.createdAt), 'd MMM, HH:mm', { locale: es }) : 'Reciente'}
                  </span>
                </div>
              </div>
            ))}
            {recentActivity.length === 0 && (
              <div className="py-12 text-center text-gray-400 italic">
                {t('no_recent_activity')}
              </div>
            )}
          </div>
          <button 
            onClick={() => setIsHistoryOpen(true)}
            className="btn-secondary w-full mt-8 text-sm flex items-center justify-center gap-2"
          >
            <History size={16} /> {t('view_history')}
          </button>
        </div>
      </div>

      {/* Modals */}
      <AnimatePresence>
        {selectedItem && (
          <DetailModal item={selectedItem} onClose={() => setSelectedItem(null)} />
        )}

        {(isHistoryOpen || isUpcomingOpen) && (
          <div className="fixed inset-0 z-[80] flex items-center justify-center p-4 bg-black/50 backdrop-blur-sm">
            <motion.div 
              initial={{ opacity: 0, y: 20 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: 20 }}
              className="bg-white dark:bg-gray-900 rounded-3xl p-8 max-w-2xl w-full max-h-[80vh] overflow-hidden flex flex-col shadow-2xl"
            >
              <div className="flex items-center justify-between mb-6">
                <h3 className="text-2xl font-bold text-black dark:text-white">
                  {isHistoryOpen ? 'Historial de Actividad' : 'Próximas Entregas y Mantenimientos'}
                </h3>
                <button 
                  onClick={() => { setIsHistoryOpen(false); setIsUpcomingOpen(false); }}
                  className="p-2 hover:bg-gray-100 dark:hover:bg-white/10 rounded-full transition-colors"
                >
                  <X size={20} />
                </button>
              </div>

              <div className="flex-1 overflow-y-auto pr-2 space-y-4">
                {(isHistoryOpen ? allActivity : allUpcoming).map((item) => (
                  <div 
                    key={item.id}
                    onClick={() => {
                      setSelectedItem(item);
                      setIsHistoryOpen(false);
                      setIsUpcomingOpen(false);
                    }}
                    className="flex items-center gap-4 p-4 rounded-2xl bg-gray-50 dark:bg-white/10 hover:bg-white dark:hover:bg-white/20 hover:shadow-md transition-all border border-transparent hover:border-glacier-blue/20 cursor-pointer"
                  >
                    <div className={`w-12 h-12 rounded-xl flex items-center justify-center ${
                      item.type === 'maintenance' ? 'bg-orange-100 text-orange-600' : 'bg-blue-100 text-blue-600'
                    }`}>
                      {item.type === 'maintenance' ? <Wrench size={24} /> : <Calendar size={24} />}
                    </div>
                    <div className="flex-1">
                      <p className="font-bold text-sm text-black dark:text-white">
                        {item.vehicleName} - {'clientName' in item ? (item as any).clientName : (item as any).type}
                      </p>
                      <p className="text-xs text-gray-500">
                        {item.startDate} {(item as any).deliveryTime || (item as any).startTime || ''}
                      </p>
                    </div>
                    <ChevronRight size={18} className="text-gray-300" />
                  </div>
                ))}
              </div>
            </motion.div>
          </div>
        )}
      </AnimatePresence>
    </div>
  );
};
