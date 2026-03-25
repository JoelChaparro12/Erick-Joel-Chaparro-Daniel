import React from 'react';
import { 
  LayoutDashboard, 
  Car, 
  Calendar, 
  History, 
  Settings as SettingsIcon, 
  LogOut, 
  MessageSquare, 
  Menu,
  X,
  Bell,
  User,
  Database,
  Search
} from 'lucide-react';
import { motion, AnimatePresence } from 'motion/react';
import { clsx, type ClassValue } from 'clsx';
import { twMerge } from 'tailwind-merge';
import { NotificationCenter } from './NotificationCenter';
import { useSettings } from '../SettingsContext';

function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs));
}

interface SidebarProps {
  activeTab: string;
  setActiveTab: (tab: string) => void;
  user: any;
  onLogout: () => void;
  isOpen: boolean;
  setIsOpen: (open: boolean) => void;
}

export const Sidebar = ({ activeTab, setActiveTab, user, onLogout, isOpen, setIsOpen }: SidebarProps) => {
  const { settings, t } = useSettings();

  const menuItems = [
    { id: 'dashboard', label: t('dashboard'), icon: LayoutDashboard },
    { id: 'fleet', label: t('fleet'), icon: Car },
    { id: 'crm', label: t('crm'), icon: Database },
    { id: 'reservations', label: t('calendar'), icon: Calendar },
    { id: 'maintenance', label: t('maintenance'), icon: History },
    { id: 'ai-chat', label: 'AI Agent', icon: MessageSquare },
    { id: 'settings', label: t('settings'), icon: SettingsIcon },
  ];

  return (
    <>
      {/* Mobile Overlay */}
      <AnimatePresence>
        {isOpen && (
          <motion.div 
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            onClick={() => setIsOpen(false)}
            className="fixed inset-0 bg-black/50 backdrop-blur-sm z-40 lg:hidden"
          />
        )}
      </AnimatePresence>

      <div className={cn(
        "glass-sidebar h-screen transition-all duration-300 flex flex-col z-50 fixed lg:relative",
        isOpen ? "w-72 translate-x-0" : "w-20 -translate-x-full lg:translate-x-0"
      )}>
        <div className="p-6 flex items-center justify-between">
          <div className={cn("flex items-center gap-3 overflow-hidden", !isOpen && "lg:hidden")}>
            <div className="w-12 h-12 bg-glacier-blue rounded-2xl flex items-center justify-center text-white font-bold text-2xl overflow-hidden shadow-lg shadow-glacier-blue/20">
              {settings.logoUrl ? (
                <img 
                  src={settings.logoUrl} 
                  alt={settings.companyName || "RutaGO"} 
                  className="w-full h-full object-cover"
                />
              ) : (
                <Car size={28} />
              )}
            </div>
            <div className="flex flex-col">
              <span className="font-display font-bold text-xl tracking-tight leading-none">
                {settings.companyName || "RutaGO"}
              </span>
              <span className="text-[10px] text-glacier-blue font-bold tracking-widest uppercase opacity-70">
                Mobility System
              </span>
            </div>
          </div>
          <button onClick={() => setIsOpen(!isOpen)} className="p-2 hover:bg-gray-100 dark:hover:bg-gray-800 rounded-lg transition-colors">
            {isOpen ? <X size={20} /> : <Menu size={20} />}
          </button>
        </div>

        <nav className="flex-1 px-4 space-y-2 mt-4">
          {menuItems.map((item) => (
            <button
              key={item.id}
              onClick={() => {
                setActiveTab(item.id);
                if (window.innerWidth < 1024) setIsOpen(false);
              }}
              className={cn(
                "nav-item w-full",
                activeTab === item.id && "nav-item-active",
                !isOpen && "justify-center px-0"
              )}
            >
              <item.icon size={22} />
              {isOpen && <span className="font-medium">{item.label}</span>}
            </button>
          ))}
        </nav>

        <div className="p-4 border-t border-gray-100 dark:border-gray-800">
          {user ? (
            <div className={cn("flex items-center gap-3 p-2", !isOpen && "justify-center")}>
              <div className="w-10 h-10 rounded-full bg-gray-200 overflow-hidden border-2 border-glacier-blue shadow-sm">
                <img 
                  src={settings.operatorPhotoUrl || user.photoURL || `https://ui-avatars.com/api/?name=${user.displayName}`} 
                  alt="User" 
                  className="w-full h-full object-cover"
                />
              </div>
              {isOpen && (
                <div className="flex-1 overflow-hidden">
                  <p className="text-sm font-semibold truncate">{user.displayName}</p>
                  <button onClick={onLogout} className="text-xs text-red-500 hover:underline flex items-center gap-1">
                    <LogOut size={12} /> {t('logout')}
                  </button>
                </div>
              )}
            </div>
          ) : (
            <button className={cn("btn-primary w-full flex items-center gap-2", !isOpen && "p-2")}>
              <User size={20} />
              {isOpen && "Iniciar Sesión"}
            </button>
          )}
        </div>
      </div>
    </>
  );
};

export const TopBar = ({ 
  activeTab, 
  isSidebarOpen, 
  setIsSidebarOpen 
}: { 
  activeTab: string;
  isSidebarOpen: boolean;
  setIsSidebarOpen: (open: boolean) => void;
}) => {
  const { t } = useSettings();
  
  const getTitle = () => {
    switch(activeTab) {
      case 'dashboard': return t('dashboard');
      case 'fleet': return t('fleet');
      case 'crm': return t('crm');
      case 'reservations': return t('calendar');
      case 'maintenance': return t('maintenance');
      case 'ai-chat': return 'AI Agent';
      case 'settings': return t('settings');
      default: return activeTab;
    }
  };

  return (
    <header className="glass-topbar h-16 flex items-center justify-between px-4 md:px-8 sticky top-0 z-40">
      <div className="flex items-center gap-4">
        <button 
          onClick={() => setIsSidebarOpen(!isSidebarOpen)}
          className="p-2 hover:bg-gray-100 dark:hover:bg-gray-800 rounded-lg transition-colors lg:hidden"
        >
          <Menu size={24} />
        </button>
        <h2 className="font-display font-bold text-lg md:text-xl">
          {getTitle()}
        </h2>
      </div>
      
      <div className="flex items-center gap-2 md:gap-4">
        <div className="relative hidden sm:block">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400" size={16} />
          <input 
            type="text" 
            placeholder={t('search')} 
            className="bg-gray-100 dark:bg-gray-800 border-none rounded-xl pl-10 pr-4 py-2 text-sm w-64 focus:ring-2 focus:ring-glacier-blue transition-all"
          />
        </div>
        <NotificationCenter />
      </div>
    </header>
  );
};
