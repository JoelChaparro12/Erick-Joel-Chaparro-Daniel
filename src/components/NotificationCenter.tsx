import React from 'react';
import { motion, AnimatePresence } from 'motion/react';
import { Bell, X, Check, Info, AlertTriangle, Truck, Loader2 } from 'lucide-react';
import { db, auth, handleFirestoreError, OperationType } from '../firebase';
import { collection, query, orderBy, onSnapshot, doc, updateDoc, arrayUnion } from 'firebase/firestore';
import { format, isSameDay, parseISO } from 'date-fns';
import { es } from 'date-fns/locale';
import type { Notification } from '../types';

export const NotificationCenter = () => {
  const [notifications, setNotifications] = React.useState<Notification[]>([]);
  const [isOpen, setIsOpen] = React.useState(false);
  const [loading, setLoading] = React.useState(true);

  React.useEffect(() => {
    const q = query(collection(db, 'notifications'), orderBy('createdAt', 'desc'));
    const unsubscribe = onSnapshot(q, (snapshot) => {
      const list = snapshot.docs.map(doc => ({ id: doc.id, ...doc.data() } as Notification));
      setNotifications(list);
      setLoading(false);
    }, (error) => {
      handleFirestoreError(error, OperationType.LIST, 'notifications');
    });
    return () => unsubscribe();
  }, []);

  const unreadCount = notifications.filter(n => !n.readBy.includes(auth.currentUser?.uid || '')).length;

  const markAsRead = async (id: string) => {
    if (!auth.currentUser) return;
    try {
      await updateDoc(doc(db, 'notifications', id), {
        readBy: arrayUnion(auth.currentUser.uid)
      });
    } catch (error) {
      console.error('Error marking notification as read:', error);
    }
  };

  const getIcon = (type: string) => {
    switch (type) {
      case 'success': return <Check className="text-green-500" size={18} />;
      case 'warning': return <AlertTriangle className="text-yellow-500" size={18} />;
      case 'delivery': return <Truck className="text-blue-500" size={18} />;
      default: return <Info className="text-glacier-blue" size={18} />;
    }
  };

  return (
    <div className="relative">
      <button 
        onClick={() => setIsOpen(!isOpen)}
        className="relative p-2 hover:bg-gray-100 rounded-xl transition-all group"
      >
        <Bell size={20} className="text-gray-500 group-hover:text-glacier-blue" />
        {unreadCount > 0 && (
          <span className="absolute top-1 right-1 w-4 h-4 bg-red-500 text-white text-[10px] font-bold flex items-center justify-center rounded-full border-2 border-white">
            {unreadCount}
          </span>
        )}
      </button>

      <AnimatePresence>
        {isOpen && (
          <>
            <div className="fixed inset-0 z-40" onClick={() => setIsOpen(false)} />
            <motion.div
              initial={{ opacity: 0, y: 10, scale: 0.95 }}
              animate={{ opacity: 1, y: 0, scale: 1 }}
              exit={{ opacity: 0, y: 10, scale: 0.95 }}
              className="absolute right-0 mt-2 w-80 md:w-96 bg-white rounded-2xl shadow-2xl border border-gray-100 z-50 overflow-hidden"
            >
              <div className="p-4 bg-gray-50 border-b border-gray-100 flex items-center justify-between">
                <h4 className="font-bold text-sm">Notificaciones</h4>
                <button onClick={() => setIsOpen(false)} className="text-gray-400 hover:text-gray-600">
                  <X size={18} />
                </button>
              </div>

              <div className="max-h-[400px] overflow-y-auto">
                {loading ? (
                  <div className="p-8 flex justify-center">
                    <Loader2 className="animate-spin text-glacier-blue" size={24} />
                  </div>
                ) : notifications.length === 0 ? (
                  <div className="p-8 text-center text-gray-400 italic text-sm">
                    No tienes notificaciones nuevas.
                  </div>
                ) : (
                  <div className="divide-y divide-gray-50">
                    {notifications.map((n) => {
                      const isRead = n.readBy.includes(auth.currentUser?.uid || '');
                      return (
                        <div 
                          key={n.id} 
                          className={`p-4 hover:bg-gray-50 transition-all cursor-pointer flex gap-3 ${!isRead ? 'bg-glacier-blue/5' : ''}`}
                          onClick={() => markAsRead(n.id)}
                        >
                          <div className="mt-1 shrink-0">
                            {getIcon(n.type)}
                          </div>
                          <div className="flex-1 space-y-1">
                            <p className={`text-sm ${!isRead ? 'font-bold' : 'text-gray-700'}`}>{n.title}</p>
                            <p className="text-xs text-gray-500 leading-relaxed">{n.message}</p>
                            <p className="text-[10px] text-gray-400 font-medium uppercase">
                              {format(parseISO(n.createdAt), 'd MMM, HH:mm', { locale: es })}
                            </p>
                          </div>
                          {!isRead && (
                            <div className="w-2 h-2 bg-glacier-blue rounded-full mt-2" />
                          )}
                        </div>
                      );
                    })}
                  </div>
                )}
              </div>

              <div className="p-3 bg-gray-50 border-t border-gray-100 text-center">
                <button className="text-[10px] font-bold text-glacier-blue uppercase tracking-widest hover:underline">
                  Ver todo el historial
                </button>
              </div>
            </motion.div>
          </>
        )}
      </AnimatePresence>
    </div>
  );
};
