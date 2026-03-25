import React from 'react';
import { db, createNotification } from '../firebase';
import { collection, query, where, getDocs, onSnapshot } from 'firebase/firestore';
import { format, isSameDay, parseISO } from 'date-fns';
import type { Reservation, Notification } from '../types';

export const NotificationManager = () => {
  const [lastCheckDate, setLastCheckDate] = React.useState<string | null>(null);

  React.useEffect(() => {
    const today = format(new Date(), 'yyyy-MM-dd');
    if (lastCheckDate === today) return;

    const checkDeliveries = async () => {
      try {
        // 1. Get today's reservations
        const q = query(
          collection(db, 'reservations'), 
          where('startDate', '==', today),
          where('status', '==', 'confirmed')
        );
        const snapshot = await getDocs(q);
        const todayReservations = snapshot.docs.map(doc => ({ id: doc.id, ...doc.data() } as Reservation));

        // 2. Get existing delivery notifications for today
        const qNotif = query(
          collection(db, 'notifications'),
          where('type', '==', 'delivery'),
          where('targetDate', '==', today)
        );
        const snapshotNotif = await getDocs(qNotif);
        const existingNotifs = snapshotNotif.docs.map(doc => ({ id: doc.id, ...doc.data() } as Notification));

        // 3. Create notifications for missing deliveries
        for (const res of todayReservations) {
          const alreadyNotified = existingNotifs.some(n => n.message.includes(res.vehicleName) && n.message.includes(res.clientName));
          if (!alreadyNotified) {
            await createNotification(
              'Entrega Programada para Hoy',
              `Hoy hay que entregar la unidad ${res.vehicleName} a las ${res.deliveryTime || '00:00'} al cliente ${res.clientName}.`,
              'delivery',
              today
            );
          }
        }
        
        setLastCheckDate(today);
      } catch (error) {
        console.error('Error checking today deliveries:', error);
      }
    };

    checkDeliveries();
  }, [lastCheckDate]);

  return null; // This component doesn't render anything
};
