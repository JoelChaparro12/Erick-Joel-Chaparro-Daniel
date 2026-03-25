import React from 'react';
import { motion } from 'motion/react';
import { 
  TrendingUp, 
  TrendingDown,
  Users, 
  Car, 
  AlertCircle,
  MapPin,
  Clock,
  Loader2,
  Calendar
} from 'lucide-react';
import { db, handleFirestoreError, OperationType } from '../firebase';
import { collection, query, orderBy, onSnapshot } from 'firebase/firestore';
import { format, isAfter, parseISO, startOfMonth, endOfMonth } from 'date-fns';
import { es } from 'date-fns/locale';
import type { Vehicle, Reservation } from '../types';

import { useSettings } from '../SettingsContext';

const StatCard = ({ title, value, icon: Icon, trend, color }: any) => (
  <motion.div 
    initial={{ opacity: 0, y: 20 }}
    animate={{ opacity: 1, y: 0 }}
    className="glass-card p-6 flex flex-col gap-4"
  >
    <div className="flex items-center justify-between">
      <div className={`p-3 rounded-xl ${color} bg-opacity-10`}>
        <Icon className={color.replace('bg-', 'text-')} size={24} />
      </div>
      {trend && (
        <span className="text-xs font-bold text-green-500 bg-green-500/10 px-2 py-1 rounded-full">
          +{trend}%
        </span>
      )}
    </div>
    <div>
      <p className="text-sm text-gray-500 font-medium">{title}</p>
      <h3 className="text-2xl font-bold mt-1 text-black">{value}</h3>
    </div>
  </motion.div>
);

export const Dashboard = () => {
  const [vehicles, setVehicles] = React.useState<Vehicle[]>([]);
  const [reservations, setReservations] = React.useState<Reservation[]>([]);
  const [maintenanceRecords, setMaintenanceRecords] = React.useState<any[]>([]);
  const [loading, setLoading] = React.useState(true);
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
      setMaintenanceRecords(snapshot.docs.map(doc => ({ id: doc.id, ...doc.data() })));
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

  const upcomingDeliveries = reservations
    .filter(res => {
      try {
        return isAfter(parseISO(res.startDate), new Date()) && res.status === 'confirmed';
      } catch (e) {
        return false;
      }
    })
    .sort((a, b) => parseISO(a.startDate).getTime() - parseISO(b.startDate).getTime())
    .slice(0, 5);

  const stats = [
    { title: t('vehicles_in_fleet'), value: vehicles.length.toString(), icon: Car, trend: '12', color: 'bg-glacier-blue' },
    { title: t('monthly_reservations'), value: currentMonthReservations.length.toString(), icon: Calendar, trend: '5', color: 'bg-purple-500' },
    { title: t('monthly_revenue'), value: `$${monthlyRevenue.toLocaleString()}`, icon: TrendingUp, trend: '8', color: 'bg-green-500' },
    { title: 'Gastos de Mantenimiento', value: `$${monthlyMaintenanceExpenses.toLocaleString()}`, icon: TrendingDown, color: 'bg-red-500' },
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
            <h3 className="font-display font-bold text-lg text-black">{t('upcoming_deliveries')}</h3>
            <button className="text-glacier-blue text-sm font-semibold hover:underline">{t('view_all')}</button>
          </div>
          <div className="space-y-4">
            {upcomingDeliveries.map((delivery) => (
              <div key={delivery.id} className="flex items-center gap-4 p-4 rounded-2xl bg-gray-50 dark:bg-white/10 hover:bg-white dark:hover:bg-white/20 hover:shadow-md transition-all border border-transparent hover:border-glacier-blue/20">
                <div className="w-12 h-12 rounded-xl bg-green-100 dark:bg-green-900/30 flex items-center justify-center text-green-600 dark:text-green-400">
                  <Clock size={24} />
                </div>
                <div className="flex-1">
                  <p className="font-bold text-sm text-black">{delivery.vehicleName} - {delivery.clientName}</p>
                  <p className="text-xs text-gray-500 flex items-center gap-1">
                    <MapPin size={12} /> {delivery.destination || 'Sin destino'}
                  </p>
                </div>
                <div className="text-right">
                  <p className="font-bold text-sm text-glacier-blue">{delivery.startDate}</p>
                  <p className="text-[10px] font-bold text-gray-400 uppercase tracking-widest">{delivery.deliveryTime || '00:00'}</p>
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
          <h3 className="font-display font-bold text-lg mb-6 text-black">{t('recent_activity')}</h3>
          <div className="space-y-6">
            {reservations.slice(0, 5).map((activity) => (
              <div key={activity.id} className="flex gap-4">
                <div className="w-10 h-10 rounded-full bg-gray-100 dark:bg-white/10 flex items-center justify-center shrink-0">
                  <Clock size={18} className="text-gray-400" />
                </div>
                <div className="flex-1">
                  <p className="text-sm font-semibold text-black">{activity.clientName}</p>
                  <p className="text-xs text-gray-500">{activity.status === 'confirmed' ? 'Reservó' : 'Apartó'} {activity.vehicleName}</p>
                  <span className="text-[10px] text-gray-400 uppercase tracking-wider font-bold">
                    {activity.createdAt ? format(parseISO(activity.createdAt), 'd MMM, HH:mm', { locale: es }) : 'Reciente'}
                  </span>
                </div>
              </div>
            ))}
            {reservations.length === 0 && (
              <div className="py-12 text-center text-gray-400 italic">
                {t('no_recent_activity')}
              </div>
            )}
          </div>
          <button className="btn-secondary w-full mt-8 text-sm">{t('view_history')}</button>
        </div>
      </div>
    </div>
  );
};
