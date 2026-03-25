import React from 'react';
import { motion, AnimatePresence } from 'motion/react';
import { 
  User, 
  Shield, 
  Building, 
  Image as ImageIcon, 
  Globe, 
  Moon, 
  Sun, 
  Save,
  Loader2,
  Camera,
  Upload
} from 'lucide-react';
import { auth } from '../firebase';
import { useSettings } from '../SettingsContext';

import { toast } from 'sonner';

export const Settings = () => {
  const { settings, updateSettings, t } = useSettings();
  const [localSettings, setLocalSettings] = React.useState(settings);
  const [saving, setSaving] = React.useState(false);
  const [activeSection, setActiveSection] = React.useState<'account' | 'company' | 'app'>('account');

  React.useEffect(() => {
    setLocalSettings(settings);
  }, [settings]);

  const handleSave = async () => {
    setSaving(true);
    try {
      await updateSettings(localSettings);
      toast.success(t('success_save'));
    } catch (error) {
      toast.error(t('error_save'));
    } finally {
      setSaving(false);
    }
  };

  const handleChange = (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement | HTMLSelectElement>) => {
    const { name, value } = e.target;
    setLocalSettings(prev => ({ ...prev, [name]: value }));
  };

  const handleFileUpload = (e: React.ChangeEvent<HTMLInputElement>, field: 'operatorPhotoUrl' | 'logoUrl') => {
    const file = e.target.files?.[0];
    if (file) {
      if (file.size > 1024 * 1024) { // 1MB limit
        toast.error(t('image_too_large'));
        return;
      }
      const reader = new FileReader();
      reader.onloadend = () => {
        setLocalSettings(prev => ({ ...prev, [field]: reader.result as string }));
      };
      reader.readAsDataURL(file);
    }
  };

  return (
    <div className="p-8 max-w-4xl mx-auto space-y-8">
      <div className="flex items-center justify-between">
        <div>
          <h3 className="font-display font-bold text-2xl">{t('settings')}</h3>
          <p className="text-sm text-gray-500">Personaliza tu experiencia en RutaGO</p>
        </div>
        <button 
          onClick={handleSave}
          disabled={saving}
          className="btn-primary flex items-center gap-2 px-6 py-2"
        >
          {saving ? <Loader2 className="animate-spin" size={18} /> : <Save size={18} />}
          {saving ? t('saving') : t('save_changes')}
        </button>
      </div>

      <div className="flex flex-col md:flex-row gap-8">
        {/* Sidebar de Ajustes */}
        <div className="w-full md:w-64 space-y-2">
          <button 
            onClick={() => setActiveSection('account')}
            className={`w-full flex items-center gap-3 p-4 rounded-2xl transition-all font-bold text-sm ${activeSection === 'account' ? 'bg-glacier-blue text-white shadow-lg shadow-glacier-blue/20' : 'bg-white dark:bg-gray-800 text-gray-500 hover:bg-gray-50 dark:hover:bg-gray-700'}`}
          >
            <User size={20} /> {t('account')}
          </button>
          <button 
            onClick={() => setActiveSection('company')}
            className={`w-full flex items-center gap-3 p-4 rounded-2xl transition-all font-bold text-sm ${activeSection === 'company' ? 'bg-glacier-blue text-white shadow-lg shadow-glacier-blue/20' : 'bg-white dark:bg-gray-800 text-gray-500 hover:bg-gray-50 dark:hover:bg-gray-700'}`}
          >
            <Building size={20} /> {t('company')}
          </button>
          <button 
            onClick={() => setActiveSection('app')}
            className={`w-full flex items-center gap-3 p-4 rounded-2xl transition-all font-bold text-sm ${activeSection === 'app' ? 'bg-glacier-blue text-white shadow-lg shadow-glacier-blue/20' : 'bg-white dark:bg-gray-800 text-gray-500 hover:bg-gray-50 dark:hover:bg-gray-700'}`}
          >
            <Globe size={20} /> {t('application')}
          </button>
        </div>

        {/* Contenido de Ajustes */}
        <div className="flex-1">
          <motion.div
            key={activeSection}
            initial={{ opacity: 0, x: 20 }}
            animate={{ opacity: 1, x: 0 }}
            className="glass-card p-8 space-y-8 settings-menu-text"
          >
            {activeSection === 'account' && (
              <div className="space-y-6">
                <div className="flex items-center gap-6">
                  <div className="relative group">
                    <div className="w-24 h-24 rounded-full bg-gray-100 dark:bg-gray-800 overflow-hidden border-4 border-white dark:border-gray-700 shadow-md">
                      <img 
                        src={localSettings.operatorPhotoUrl || `https://ui-avatars.com/api/?name=${auth.currentUser?.displayName}`} 
                        alt="Profile" 
                        className="w-full h-full object-cover"
                      />
                    </div>
                    <label className="absolute bottom-0 right-0 p-2 bg-glacier-blue text-white rounded-full shadow-lg hover:scale-110 transition-all cursor-pointer">
                      <Camera size={16} />
                      <input 
                        type="file" 
                        className="hidden" 
                        accept="image/png, image/jpeg"
                        onChange={(e) => handleFileUpload(e, 'operatorPhotoUrl')}
                      />
                    </label>
                  </div>
                  <div>
                    <h4 className="font-bold text-lg">{auth.currentUser?.displayName}</h4>
                    <p className="text-sm text-gray-500">{auth.currentUser?.email}</p>
                  </div>
                </div>

                <div className="grid grid-cols-1 gap-6 pt-4">
                  <div className="space-y-2">
                    <label className="text-sm font-bold text-gray-700 dark:text-white flex items-center gap-2">
                      <Shield size={16} className="text-glacier-blue" /> {t('security')}
                    </label>
                    <button className="w-full p-4 bg-gray-50 dark:bg-gray-800 border border-gray-200 dark:border-gray-700 rounded-xl text-left text-sm font-medium hover:bg-gray-100 dark:hover:bg-gray-700 transition-all flex items-center justify-between">
                      <span>Cambiar contraseña de administrador</span>
                      <span className="text-glacier-blue font-bold">{t('update')}</span>
                    </button>
                  </div>
                </div>
              </div>
            )}

            {activeSection === 'company' && (
              <div className="space-y-6">
                <div className="space-y-4">
                  <div className="space-y-2">
                    <label className="text-sm font-bold text-gray-700 dark:text-white">{t('company_name')}</label>
                    <input 
                      type="text"
                      name="companyName"
                      value={localSettings.companyName}
                      onChange={handleChange}
                      placeholder="Mi Empresa de Transporte"
                      className="w-full p-3 bg-gray-50 dark:bg-gray-800 border border-gray-200 dark:border-gray-700 rounded-xl focus:ring-2 focus:ring-glacier-blue transition-all"
                    />
                  </div>
                  <div className="space-y-2">
                    <label className="text-sm font-bold text-gray-700 dark:text-white">{t('fiscal_data')}</label>
                    <textarea 
                      name="fiscalData"
                      value={localSettings.fiscalData}
                      onChange={handleChange}
                      placeholder="RFC: XAXX010101000&#10;Dirección: Calle Falsa 123..."
                      className="w-full h-32 p-4 bg-gray-50 dark:bg-gray-800 border border-gray-200 dark:border-gray-700 rounded-xl focus:ring-2 focus:ring-glacier-blue transition-all text-sm"
                    />
                  </div>
                  <div className="space-y-2">
                    <label className="text-sm font-bold text-gray-700 dark:text-white flex items-center gap-2">
                      <ImageIcon size={16} className="text-glacier-blue" /> {t('logo_url')}
                    </label>
                    <div className="flex gap-4">
                      <input 
                        type="text"
                        name="logoUrl"
                        value={localSettings.logoUrl}
                        onChange={handleChange}
                        placeholder="https://ejemplo.com/logo.png"
                        className="flex-1 p-3 bg-gray-50 dark:bg-gray-800 border border-gray-200 dark:border-gray-700 rounded-xl focus:ring-2 focus:ring-glacier-blue transition-all"
                      />
                      <label className="btn-secondary flex items-center gap-2 cursor-pointer whitespace-nowrap">
                        <Upload size={18} />
                        {t('upload_image')}
                        <input 
                          type="file" 
                          className="hidden" 
                          accept="image/png, image/jpeg"
                          onChange={(e) => handleFileUpload(e, 'logoUrl')}
                        />
                      </label>
                    </div>
                    {localSettings.logoUrl && (
                      <div className="mt-4 p-4 border border-dashed border-gray-200 dark:border-gray-700 rounded-xl flex items-center justify-center bg-gray-50 dark:bg-gray-800">
                        <img src={localSettings.logoUrl} alt="Logo Preview" className="max-h-20 object-contain" />
                      </div>
                    )}
                  </div>
                </div>
              </div>
            )}

            {activeSection === 'app' && (
              <div className="space-y-6">
                <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                  <div className="space-y-2">
                    <label className="text-sm font-bold text-gray-700 dark:text-white flex items-center gap-2">
                      <Globe size={16} className="text-glacier-blue" /> {t('language')}
                    </label>
                    <select 
                      name="language"
                      value={localSettings.language}
                      onChange={handleChange}
                      className="w-full p-3 bg-gray-50 dark:bg-gray-800 border border-gray-200 dark:border-gray-700 rounded-xl focus:ring-2 focus:ring-glacier-blue transition-all"
                    >
                      <option value="es">Español</option>
                      <option value="en">English</option>
                    </select>
                  </div>
                  <div className="space-y-2">
                    <label className="text-sm font-bold text-gray-700 dark:text-white flex items-center gap-2">
                      {localSettings.theme === 'light' ? <Sun size={16} className="text-yellow-500" /> : <Moon size={16} className="text-glacier-blue" />} {t('theme')}
                    </label>
                    <select 
                      name="theme"
                      value={localSettings.theme}
                      onChange={handleChange}
                      className="w-full p-3 bg-gray-50 dark:bg-gray-800 border border-gray-200 dark:border-gray-700 rounded-xl focus:ring-2 focus:ring-glacier-blue transition-all"
                    >
                      <option value="light">{t('light')}</option>
                      <option value="dark">{t('dark')}</option>
                    </select>
                  </div>
                </div>
              </div>
            )}
          </motion.div>
        </div>
      </div>
    </div>
  );
};
