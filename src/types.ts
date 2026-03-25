export interface Vehicle {
  id: string;
  plate: string;
  model: string;
  brand: string;
  year: number;
  status: 'available' | 'in-use' | 'maintenance' | 'reserved';
  type: 'sedan' | 'suv' | 'truck' | 'van';
  fuelType: 'gasoline' | 'diesel' | 'electric' | 'hybrid';
  mileage: number;
  passengerCapacity: number;
  lastMaintenance: string;
  nextMaintenance: string;
  location: {
    lat: number;
    lng: number;
    address: string;
  };
  imageUrl?: string;
}

export interface Reservation {
  id: string;
  vehicleId: string;
  vehicleName: string; // Added for easy display
  sellerName: string; // Added
  clientName: string;
  clientPhone: string; // Added
  startDate: string;
  endDate: string;
  deliveryTime: string; // Added
  estimatedReceptionTime?: string; // Added
  serviceType?: 'turismo' | 'escolar' | 'corporativo' | 'familiar' | 'otros'; // Added
  otherServiceType?: string; // Added
  status: 'pending' | 'confirmed'; // Updated
  destination: string;
  price: number; // Added
  notes: string; // Added
  createdAt: string;
}

export interface UserSettings {
  id: string;
  userId: string;
  companyName?: string;
  fiscalData?: string;
  logoUrl?: string;
  language: 'es' | 'en';
  theme: 'light' | 'dark';
  operatorPhotoUrl?: string;
}

export interface MaintenanceRecord {
  id: string;
  vehicleId: string;
  vehicleName: string;
  type: 'Preventivo' | 'Correctivo' | 'Cambio de Aceite' | 'Llantas' | 'Frenos';
  startDate: string;
  endDate: string;
  startTime?: string;
  endTime?: string;
  mileage: number;
  cost: number;
  provider: string;
  invoiceUrl?: string;
  status: 'scheduled' | 'in-progress' | 'completed';
  priority: 'low' | 'medium' | 'high';
  createdAt: string;
}

export interface ChatMessage {
  id: string;
  role: 'user' | 'model';
  text: string;
  timestamp: Date;
}

export interface Notification {
  id: string;
  title: string;
  message: string;
  type: 'info' | 'success' | 'warning' | 'delivery';
  readBy: string[]; // Array of user IDs who have read the notification
  createdAt: string;
  targetDate?: string; // For delivery reminders
}
