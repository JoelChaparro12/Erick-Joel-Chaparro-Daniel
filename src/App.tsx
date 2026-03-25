import React from 'react';
import { onAuthStateChanged, User } from 'firebase/auth';
import { db, auth, signInWithGoogle, logout, handleFirestoreError, OperationType } from './firebase';
import { doc, setDoc, getDoc } from 'firebase/firestore';
import { Sidebar, TopBar } from './components/Layout';
import { Dashboard } from './components/Dashboard';
import { FleetList } from './components/FleetList';
import { Chatbot } from './components/Chatbot';
import { CRM } from './components/CRM';
import { ReservationsCalendar } from './components/ReservationsCalendar';
import { Maintenance } from './components/Maintenance';
import { Settings } from './components/Settings';
import { ErrorBoundary } from './components/ErrorBoundary';
import { NotificationManager } from './components/NotificationManager';
import { LogIn, Car } from 'lucide-react';

import { useSettings } from './SettingsContext';

import { Toaster } from 'sonner';

function App() {
  const [user, setUser] = React.useState<User | null>(null);
  const [activeTab, setActiveTab] = React.useState('dashboard');
  const [loading, setLoading] = React.useState(true);
  const [isSidebarOpen, setIsSidebarOpen] = React.useState(window.innerWidth > 1024);
  const { settings, t } = useSettings();

  React.useEffect(() => {
    const unsubscribe = onAuthStateChanged(auth, async (user) => {
      setUser(user);
      if (user) {
        // Ensure user document exists in Firestore
        try {
          const userRef = doc(db, 'users', user.uid);
          const userSnap = await getDoc(userRef);
          if (!userSnap.exists()) {
            await setDoc(userRef, {
              uid: user.uid,
              email: user.email,
              displayName: user.displayName,
              photoURL: user.photoURL,
              role: user.email === 'tdg1030@gmail.com' ? 'admin' : 'user',
              createdAt: new Date().toISOString()
            });
          }
        } catch (error) {
          console.error('Error ensuring user document:', error);
        }
      }
      setLoading(false);
    });
    return () => unsubscribe();
  }, []);

  if (loading) {
    return (
      <div className="h-screen w-screen flex items-center justify-center bg-[#f8f9fa] dark:bg-dark-bg">
        <div className="flex flex-col items-center gap-4">
          <div className="w-16 h-16 border-4 border-glacier-blue border-t-transparent rounded-full animate-spin"></div>
          <p className="font-display font-bold text-glacier-blue animate-pulse">Cargando RutaGO...</p>
        </div>
      </div>
    );
  }

  if (!user) {
    return (
      <div className="h-screen w-screen flex flex-col items-center justify-center bg-[#f8f9fa] dark:bg-dark-bg p-6">
        <Toaster position="top-right" richColors />
        <div className="glass-card p-12 max-w-md w-full text-center space-y-8">
          <div className="flex flex-col items-center gap-4">
            <div className="w-20 h-20 bg-glacier-blue rounded-3xl flex items-center justify-center text-white shadow-xl shadow-glacier-blue/30">
              <Car size={48} />
            </div>
            <h1 className="font-display font-bold text-4xl tracking-tight">RutaGO</h1>
            <p className="text-gray-500 dark:text-gray-400">Gestión inteligente de flotas y movilidad</p>
          </div>
          
          <div className="space-y-4">
            <button 
              onClick={signInWithGoogle}
              className="w-full btn-primary py-4 flex items-center justify-center gap-3 text-lg"
            >
              <LogIn size={24} /> Iniciar con Google
            </button>
            <p className="text-xs text-gray-400">
              Al iniciar sesión, aceptas nuestros términos y condiciones de servicio.
            </p>
          </div>
        </div>
      </div>
    );
  }

  const renderContent = () => {
    switch (activeTab) {
      case 'dashboard': return <Dashboard />;
      case 'fleet': return <FleetList />;
      case 'crm': return <CRM />;
      case 'reservations': return <ReservationsCalendar />;
      case 'maintenance': return <Maintenance />;
      case 'ai-chat': return <Chatbot />;
      case 'settings': return <Settings />;
      default: return (
        <div className="p-8 flex items-center justify-center h-full">
          <div className="text-center space-y-4">
            <div className="w-16 h-16 bg-gray-100 dark:bg-gray-800 rounded-2xl flex items-center justify-center mx-auto text-gray-400">
              <Car size={32} />
            </div>
            <p className="text-gray-500 dark:text-gray-400 font-medium">Módulo "{activeTab}" en desarrollo</p>
          </div>
        </div>
      );
    }
  };

  return (
    <ErrorBoundary>
      <Toaster position="top-right" richColors />
      <NotificationManager />
      <div className="flex h-screen overflow-hidden bg-[#f8f9fa] dark:bg-dark-bg transition-colors duration-300">
        <Sidebar 
          activeTab={activeTab} 
          setActiveTab={setActiveTab} 
          user={user} 
          onLogout={logout} 
          isOpen={isSidebarOpen}
          setIsOpen={setIsSidebarOpen}
        />
        <div className="flex-1 flex flex-col overflow-hidden">
          <TopBar 
            activeTab={activeTab} 
            isSidebarOpen={isSidebarOpen}
            setIsSidebarOpen={setIsSidebarOpen}
          />
          <main className="flex-1 overflow-y-auto">
            {renderContent()}
          </main>
        </div>
      </div>
    </ErrorBoundary>
  );
}

export default App;
