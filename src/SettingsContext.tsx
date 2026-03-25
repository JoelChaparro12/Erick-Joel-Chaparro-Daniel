import React, { createContext, useContext, useState, useEffect } from 'react';
import { db, auth, handleFirestoreError, OperationType } from './firebase';
import { doc, onSnapshot, setDoc } from 'firebase/firestore';
import { UserSettings } from './types';

interface SettingsContextType {
  settings: UserSettings;
  updateSettings: (newSettings: Partial<UserSettings>) => Promise<void>;
  t: (key: string) => string;
}

const SettingsContext = createContext<SettingsContextType | undefined>(undefined);

const translations: Record<string, Record<string, string>> = {
  es: {
    'dashboard': 'Tablero',
    'fleet': 'Flota',
    'calendar': 'Calendario',
    'crm': 'CRM',
    'maintenance': 'Mantenimiento',
    'settings': 'Ajustes',
    'logout': 'Cerrar Sesión',
    'welcome': 'Bienvenido de nuevo',
    'active_units': 'Unidades Activas',
    'pending_reservations': 'Reservas Pendientes',
    'monthly_revenue': 'Ingresos Mensuales',
    'next_maintenance': 'Próximo Mantenimiento',
    'save_changes': 'Guardar Cambios',
    'saving': 'Guardando...',
    'account': 'Cuenta',
    'company': 'Empresa',
    'application': 'Aplicación',
    'language': 'Idioma',
    'theme': 'Tema',
    'light': 'Claro',
    'dark': 'Oscuro',
    'company_name': 'Nombre de la Empresa',
    'fiscal_data': 'Datos Fiscales',
    'logo_url': 'Logo de la Empresa',
    'operator_photo': 'Foto del Operador',
    'change_image': 'Cambiar Imagen',
    'upload_image': 'Subir Imagen',
    'security': 'Seguridad',
    'update': 'Actualizar',
    'search': 'Buscar...',
    'all_units': 'Todas las unidades',
    'export_excel': 'Exportar Excel',
    'export_csv': 'Exportar CSV',
    'add_unit': 'Añadir Unidad',
    'edit_unit': 'Editar Unidad',
    'brand': 'Marca',
    'model': 'Modelo',
    'year': 'Año',
    'plate': 'Placa',
    'capacity': 'Capacidad',
    'status': 'Estado',
    'fuel': 'Combustible',
    'location': 'Ubicación',
    'available': 'Disponible',
    'busy': 'Ocupado',
    'maintenance_status': 'Mantenimiento',
    'gasoline': 'Gasolina',
    'diesel': 'Diesel',
    'hybrid': 'Híbrido',
    'electric': 'Eléctrico',
    'van': 'Camioneta',
    'bus': 'Autobús',
    'car': 'Auto',
    'cancel': 'Cancelar',
    'save': 'Guardar',
    'notifications': 'Notificaciones',
    'no_notifications': 'No hay notificaciones',
    'mark_as_read': 'Marcar como leído',
    'delete': 'Eliminar',
    'client': 'Cliente',
    'phone': 'Teléfono',
    'destination': 'Destino',
    'price': 'Precio',
    'start_date': 'Fecha Inicio',
    'end_date': 'Fecha Fin',
    'service_type': 'Tipo de Servicio',
    'other': 'Otro',
    'notes': 'Notas',
    'add_reservation': 'Nueva Reservación',
    'edit_reservation': 'Editar Reservación',
    'confirm_delete': '¿Estás seguro de eliminar este registro?',
    'success_save': 'Cambios guardados con éxito',
    'error_save': 'Error al guardar los cambios',
    'image_too_large': 'La imagen es demasiado grande (máx 1MB)',
    'vehicles_in_fleet': 'Vehículos en Flota',
    'monthly_reservations': 'Reservas del Mes',
    'in_maintenance': 'En Mantenimiento',
    'upcoming_deliveries': 'Próximas Entregas',
    'recent_activity': 'Actividad Reciente',
    'view_all': 'Ver todas',
    'no_upcoming_deliveries': 'No hay entregas próximas programadas.',
    'no_recent_activity': 'Sin actividad reciente.',
    'view_history': 'Ver todo el historial',
    'search_placeholder': 'Buscar por placa, modelo o marca...',
    'filter': 'Filtrar',
    'passengers': 'Pasajeros',
    'details': 'Detalles',
    'add_new_unit': 'Añadir Nueva Unidad',
    'edit_unit_title': 'Editar Unidad',
    'vehicle_image': 'Imagen del Vehículo',
    'image_url_optional': 'URL de la imagen (opcional)',
    'upload_file': 'o subir archivo',
    'brand_example': 'Marca (ej. Toyota)',
    'model_example': 'Modelo (ej. Sprinter)',
    'year_example': 'Año (ej. 2024)',
    'plate_example': 'Placa/Matrícula (ej. ABC-1234)',
    'capacity_example': 'Capacidad de pasajeros',
    'vehicle_type': 'Tipo de Vehículo',
    'save_unit': 'Guardar Unidad',
    'confirm_delete_title': 'Confirmar Eliminación',
    'confirm_edit_title': 'Confirmar Edición',
    'security_password': 'Contraseña de Seguridad',
    'delete_warning': 'Esta acción es irreversible. Por favor ingresa la contraseña de administrador para continuar.',
    'edit_warning': 'Para editar los datos de la unidad, por favor ingresa la contraseña de administrador.',
    'continue': 'Continuar',
    'available_label': 'Disponible',
    'in_use_label': 'En uso',
    'maintenance_label': 'Mantenimiento',
    'reserved_label': 'Reservado',
    'no_units': 'No hay unidades registradas en la flota.',
    'mileage': 'Kilometraje',
    'next_mant_short': 'Mant',
    'type': 'Tipo',
    'maintenance_management': 'Gestión de Mantenimiento',
    'maintenance_description': 'Control preventivo y correctivo de la flota',
    'register_maintenance': 'Registrar Mantenimiento',
    'service_schedule': 'Cronograma de Servicios',
    'expense_dashboard': 'Dashboard de Gastos',
    'units_in_workshop': 'Unidades en Taller',
    'currently': 'Actualmente',
    'next_7_days': 'Próximos 7 días',
    'scheduled': 'Programados',
    'overdue_maintenance': 'Mantenimientos Vencidos',
    'requires_attention': 'Requieren atención',
    'reservation_updated': 'Reservación actualizada con éxito',
    'no_reservations_found': 'No hay reservaciones en el rango y filtro seleccionado',
    'today': 'HOY',
    'month': 'Mes',
    'week': 'Semana',
    'day': 'Día',
    'ai_chat': 'AI Agent',
  },
  en: {
    'dashboard': 'Dashboard',
    'fleet': 'Fleet',
    'calendar': 'Calendar',
    'crm': 'CRM',
    'maintenance': 'Maintenance',
    'settings': 'Settings',
    'logout': 'Logout',
    'welcome': 'Welcome back',
    'active_units': 'Active Units',
    'pending_reservations': 'Pending Reservations',
    'monthly_revenue': 'Monthly Revenue',
    'next_maintenance': 'Next Maintenance',
    'save_changes': 'Save Changes',
    'saving': 'Saving...',
    'account': 'Account',
    'company': 'Company',
    'application': 'Application',
    'language': 'Language',
    'theme': 'Theme',
    'light': 'Light',
    'dark': 'Dark',
    'company_name': 'Company Name',
    'fiscal_data': 'Fiscal Data',
    'logo_url': 'Company Logo',
    'operator_photo': 'Operator Photo',
    'change_image': 'Change Image',
    'upload_image': 'Upload Image',
    'security': 'Security',
    'update': 'Update',
    'search': 'Search...',
    'all_units': 'All units',
    'export_excel': 'Export Excel',
    'export_csv': 'Export CSV',
    'add_unit': 'Add Unit',
    'edit_unit': 'Edit Unit',
    'brand': 'Brand',
    'model': 'Model',
    'year': 'Year',
    'plate': 'Plate',
    'capacity': 'Capacity',
    'status': 'Status',
    'fuel': 'Fuel',
    'location': 'Location',
    'available': 'Available',
    'busy': 'Busy',
    'maintenance_status': 'Maintenance',
    'gasoline': 'Gasoline',
    'diesel': 'Diesel',
    'hybrid': 'Hybrid',
    'electric': 'Electric',
    'van': 'Van',
    'bus': 'Bus',
    'car': 'Car',
    'cancel': 'Cancel',
    'save': 'Save',
    'notifications': 'Notifications',
    'no_notifications': 'No notifications',
    'mark_as_read': 'Mark as read',
    'delete': 'Delete',
    'client': 'Client',
    'phone': 'Phone',
    'destination': 'Destination',
    'price': 'Price',
    'start_date': 'Start Date',
    'end_date': 'End Date',
    'service_type': 'Service Type',
    'other': 'Other',
    'notes': 'Notes',
    'add_reservation': 'New Reservation',
    'edit_reservation': 'Edit Reservation',
    'confirm_delete': 'Are you sure you want to delete this record?',
    'success_save': 'Changes saved successfully',
    'error_save': 'Error saving changes',
    'image_too_large': 'Image is too large (max 1MB)',
    'vehicles_in_fleet': 'Vehicles in Fleet',
    'monthly_reservations': 'Monthly Reservations',
    'in_maintenance': 'In Maintenance',
    'upcoming_deliveries': 'Upcoming Deliveries',
    'recent_activity': 'Recent Activity',
    'view_all': 'View All',
    'no_upcoming_deliveries': 'No upcoming deliveries scheduled.',
    'no_recent_activity': 'No recent activity.',
    'view_history': 'View History',
    'search_placeholder': 'Search by plate, model or brand...',
    'filter': 'Filter',
    'passengers': 'Passengers',
    'details': 'Details',
    'add_new_unit': 'Add New Unit',
    'edit_unit_title': 'Edit Unit',
    'vehicle_image': 'Vehicle Image',
    'image_url_optional': 'Image URL (optional)',
    'upload_file': 'or upload file',
    'brand_example': 'Brand (e.g. Toyota)',
    'model_example': 'Model (e.g. Sprinter)',
    'year_example': 'Year (e.g. 2024)',
    'plate_example': 'Plate/License (e.g. ABC-1234)',
    'capacity_example': 'Passenger Capacity',
    'vehicle_type': 'Vehicle Type',
    'save_unit': 'Save Unit',
    'confirm_delete_title': 'Confirm Deletion',
    'confirm_edit_title': 'Confirm Edit',
    'security_password': 'Security Password',
    'delete_warning': 'This action is irreversible. Please enter the administrator password to continue.',
    'edit_warning': 'To edit unit data, please enter the administrator password.',
    'continue': 'Continue',
    'available_label': 'Available',
    'in_use_label': 'In use',
    'maintenance_label': 'Maintenance',
    'reserved_label': 'Reserved',
    'no_units': 'No units registered in the fleet.',
    'mileage': 'Mileage',
    'next_mant_short': 'Mant',
    'type': 'Type',
    'maintenance_management': 'Maintenance Management',
    'maintenance_description': 'Preventive and corrective fleet control',
    'register_maintenance': 'Register Maintenance',
    'service_schedule': 'Service Schedule',
    'expense_dashboard': 'Expense Dashboard',
    'units_in_workshop': 'Units in Workshop',
    'currently': 'Currently',
    'next_7_days': 'Next 7 Days',
    'scheduled': 'Scheduled',
    'overdue_maintenance': 'Overdue Maintenance',
    'requires_attention': 'Requires Attention',
    'reservation_updated': 'Reservation updated successfully',
    'no_reservations_found': 'No reservations found in the selected range and filter',
    'today': 'TODAY',
    'month': 'Month',
    'week': 'Week',
    'day': 'Day',
    'ai_chat': 'AI Agent',
  }
};

export const SettingsProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [settings, setSettings] = useState<UserSettings>({
    id: '',
    userId: '',
    language: 'es',
    theme: 'light',
    companyName: '',
    fiscalData: '',
    logoUrl: '',
    operatorPhotoUrl: ''
  });

  useEffect(() => {
    let unsubscribeSettings: (() => void) | undefined;

    const unsubscribeAuth = auth.onAuthStateChanged(user => {
      console.log('Auth state changed:', user?.email);
      if (user) {
        const docRef = doc(db, 'settings', user.uid);
        unsubscribeSettings = onSnapshot(docRef, (docSnap) => {
          if (docSnap.exists()) {
            const data = docSnap.data() as UserSettings;
            console.log('Settings updated from Firestore:', data);
            setSettings(data);
          } else {
            console.log('No settings found, creating defaults');
            const defaultSettings: UserSettings = {
              id: user.uid,
              userId: user.uid,
              language: 'es',
              theme: 'light',
              companyName: 'RutaGO',
              fiscalData: '',
              logoUrl: '',
              operatorPhotoUrl: user.photoURL || ''
            };
            setDoc(docRef, defaultSettings);
            setSettings(defaultSettings);
          }
        }, (error) => {
          console.error('Settings snapshot error:', error);
          handleFirestoreError(error, OperationType.GET, 'settings');
        });
      } else {
        if (unsubscribeSettings) {
          unsubscribeSettings();
          unsubscribeSettings = undefined;
        }
      }
    });

    return () => {
      unsubscribeAuth();
      if (unsubscribeSettings) unsubscribeSettings();
    };
  }, []);

  useEffect(() => {
    if (settings.theme === 'dark') {
      document.documentElement.classList.add('dark');
    } else {
      document.documentElement.classList.remove('dark');
    }
  }, [settings.theme]);

  const updateSettings = async (newSettings: Partial<UserSettings>) => {
    if (!auth.currentUser) return;
    try {
      console.log('Updating settings in Firestore:', newSettings);
      const docRef = doc(db, 'settings', auth.currentUser.uid);
      await setDoc(docRef, { ...settings, ...newSettings }, { merge: true });
    } catch (error) {
      console.error('Error updating settings:', error);
      handleFirestoreError(error, OperationType.UPDATE, 'settings');
    }
  };

  const t = (key: string) => {
    const lang = settings.language || 'es';
    return translations[lang][key] || key;
  };

  return (
    <SettingsContext.Provider value={{ settings, updateSettings, t }}>
      {children}
    </SettingsContext.Provider>
  );
};

export const useSettings = () => {
  const context = useContext(SettingsContext);
  if (context === undefined) {
    throw new Error('useSettings must be used within a SettingsProvider');
  }
  return context;
};
