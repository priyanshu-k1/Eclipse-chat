/* eslint-disable no-unused-vars */
/* eslint-disable react-hooks/set-state-in-effect */
import { useState, useEffect } from 'react';
import { AnimatePresence, MotionConfig, motion } from 'framer-motion';
import { Eye, EyeOff, TriangleAlert, CircleAlert, Check } from 'lucide-react';
import ThemeToggle from './ThemeToggle';

const BANNER_URL = 'https://res.cloudinary.com/dpmflnpcd/image/upload/v1797097847/21894134_2111.w030.n002.246B.p1.246_fusrqj.jpg';
const FONTS = ['Montserrat', 'Roboto', 'OpenSans', 'Lato', 'SourceSansPro', 'Raleway', 'Ubuntu', 'PTSans', 'Oswald', 'NotoSans'];
const PASSWORDS = [['current', 'currentPassword', 'Current password'], ['new', 'newPassword', 'New password'], ['confirm', 'confirmPassword', 'Confirm new password']];

const EditProfileModal = ({ isOpen, onClose, user, onUpdateProfile }) => {
  const [formData, setFormData] = useState({
    displayName: user?.displayName || '',
    currentPassword: '',
    newPassword: '',
    confirmPassword: ''
  });
  const [activeTab, setActiveTab] = useState('general');
  const [errors, setErrors] = useState({});
  const [isLoading, setIsLoading] = useState(false);
  const [successMessage, setSuccessMessage] = useState('');
  const [showPasswords, setShowPasswords] = useState({
    current: false,
    new: false,
    confirm: false
  });
  const [isInitialized, setIsInitialized] = useState(false);

  const [avatarSettings, setAvatarSettings] = useState({
    character: '', 
    font: 'Montserrat',
    backgroundColor: '#3B82F6',
    foregroundColor: '#FFFFFF',
  });

  useEffect(() => {
    if (formData.displayName && formData.displayName.length > 0) {
      setAvatarSettings(prev => ({
        ...prev,
        character: formData.displayName[0].toUpperCase()
      }));
    } else {
      setAvatarSettings(prev => ({
        ...prev,
        character: ''
      }));
    }
  }, [formData.displayName]);


  useEffect(() => {
    if (isOpen && !isInitialized) {
      setFormData({
        displayName: user?.displayName || '',
        currentPassword: '',
        newPassword: '',
        confirmPassword: ''
      });
    
      setAvatarSettings({
        character: user?.displayName?.[0]?.toUpperCase() || '', 
        font: 'Montserrat',
        backgroundColor: '#3B82F6',
        foregroundColor: '#FFFFFF',
      });
      setErrors({});
      setSuccessMessage('');
      setActiveTab('general');
      setIsInitialized(true);
    } else if (!isOpen) {
      setIsInitialized(false);
    }
  }, [isOpen, user, isInitialized]);


  const handleInputChange = (e) => {
    const { name, value } = e.target;
    setFormData(prev => ({
      ...prev,
      [name]: value
    }));
    if (errors[name]) {
      setErrors(prev => ({
        ...prev,
        [name]: ''
      }));
    }
  };

  const togglePasswordVisibility = (field) => {
    setShowPasswords(prev => ({
      ...prev,
      [field]: !prev[field]
    }));
  };

  const handleAvatarSettingChange = (e) => {
    const { name, value, type, checked } = e.target;
    setAvatarSettings(prev => ({
      ...prev,
      [name]: type === 'checkbox' ? checked : value
    }));
  };

  const handleCharacterChange = (e) => {
    const value = e.target.value.slice(0, 2);
    setAvatarSettings(prev => ({
      ...prev,
      character: value.toUpperCase()
    }));
  };

  const handleHexColorChange = (colorType, value) => {
    if (value.startsWith('#') && (value.length === 4 || value.length === 7)) {
      setAvatarSettings(prev => ({
        ...prev,
        [colorType]: value
      }));
    } else if (!value.startsWith('#') && value.length === 6) {
      setAvatarSettings(prev => ({
        ...prev,
        [colorType]: `#${value}`
      }));
    }
  };

  const generateAvatarPreview = () => {
    const { character, font, backgroundColor, foregroundColor} = avatarSettings;
    const cleanBg = backgroundColor.replace('#', '');
    const cleanFg = foregroundColor.replace('#', '');
    const displayChar = character || '?';
      return `https://placehold.co/120x120/${cleanBg}/${cleanFg}?text=${encodeURIComponent(displayChar)}&font=${encodeURIComponent(font)}&radius=50`;
  };

  const validateForm = () => {
    const newErrors = {};

    if (activeTab === 'general') {
      if (!formData.displayName.trim()) {
        newErrors.displayName = 'Display name is required';
      } else if (formData.displayName.length < 2) {
        newErrors.displayName = 'Display name must be at least 2 characters';
      }
    }

    if (activeTab === 'security') {
      if (!formData.currentPassword) {
        newErrors.currentPassword = 'Current password is required';
      }
      if (!formData.newPassword) {
        newErrors.newPassword = 'New password is required';
      } else if (formData.newPassword.length < 6) {
        newErrors.newPassword = 'Password must be at least 6 characters';
      }
      if (formData.newPassword !== formData.confirmPassword) {
        newErrors.confirmPassword = 'Passwords do not match';
      }
    }

    setErrors(newErrors);
    return Object.keys(newErrors).length === 0;
  };

  const handleSubmit = async (e) => {
    e.preventDefault();

    if (!validateForm()) return;

    setIsLoading(true);
    setErrors({});
    setSuccessMessage('');

    try {
      const updateData = {};

      if (activeTab === 'general') {
        updateData.displayName = formData.displayName;
      }

      if (activeTab === 'security') {
        updateData.currentPassword = formData.currentPassword;
        updateData.newPassword = formData.newPassword;
      }

      if (activeTab === 'avatar') {
        updateData.avatarSettings = avatarSettings;
      }
      const result = await onUpdateProfile(updateData);

      if (result.success) {
        setSuccessMessage(result.message);
        if (activeTab === 'security') {
          setFormData(prev => ({
            ...prev,
            currentPassword: '',
            newPassword: '',
            confirmPassword: ''
          }));
        }
      } else {
        setErrors({ general: result.message });
      }

    } catch (error) {
      console.error('Update error:', error);
      setErrors({ general: 'Failed to update profile. Please try again.' });
    } finally {
      setIsLoading(false);
    }
  };

  if (!isOpen) return null;

  const tabs = [['general', 'General'], ['security', 'Security'], ['avatar', 'Avatar']];
  const photo = activeTab === 'avatar' ? generateAvatarPreview() : user?.avatar;

  const switchTab = (id) => {
    setActiveTab(id);
    setErrors({});
    setSuccessMessage('');
  };

  const fieldError = (name) => errors[name] && (
    <p className="field-error"><CircleAlert size={16} strokeWidth={1.5} />{errors[name]}</p>
  );

  return (
    <MotionConfig reducedMotion="user">
      <div className="pb-6">
        <div className="relative h-36 bg-surface sm:h-44">
          <img src={BANNER_URL} alt="" className="h-full w-full object-cover" />
          <ThemeToggle className="absolute! right-3 top-3" />
        </div>

        <div className="px-6">
          <div className="relative -mt-12 grid h-24 w-24 place-items-center overflow-hidden rounded-full border-4 border-elevated bg-selected text-title-1">
            {photo ? <img src={photo} alt="Your avatar" className="h-full w-full object-cover" /> : user?.displayName?.[0]?.toUpperCase() || '?'}
          </div>
          <p className="mt-2 truncate text-title-2 text-fg">{user?.displayName || 'User'}</p>
          <p className="truncate text-caption text-fg-muted">{user?.email}</p>

          <div role="tablist" className="tabs mt-4 border-b border-line">
            {tabs.map(([id, label]) => (
              <button key={id} type="button" role="tab" aria-selected={activeTab === id} className="tab" onClick={() => switchTab(id)}>{label}</button>
            ))}
          </div>

          <form onSubmit={handleSubmit} noValidate className="mt-5 max-w-md">
            <AnimatePresence mode="wait" initial={false}>
              <motion.div key={activeTab} initial={{ opacity: 0, y: 6 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0 }} transition={{ duration: 0.14 }} className="space-y-4">
                {activeTab === 'general' && (
                  <>
                    <label className="block">
                      <span className="field-label">Display name</span>
                      <input name="displayName" className="field" value={formData.displayName} onChange={handleInputChange} aria-invalid={!!errors.displayName} />
                      {fieldError('displayName')}
                    </label>
                    <label className="block">
                      <span className="field-label">Email address</span>
                      <input type="email" className="field" value={user?.email || ''} disabled />
                      <span className="field-help block">Email address can't be changed.</span>
                    </label>
                  </>
                )}

                {activeTab === 'security' && (
                  <>
                    <p className="flex gap-2 rounded-lg bg-warning-soft p-3 text-caption text-fg">
                      <TriangleAlert size={16} strokeWidth={1.5} className="shrink-0 text-warning" />
                      Changing your password will log you out of all devices.
                    </p>
                    {PASSWORDS.map(([key, name, label]) => (
                      <div key={name}>
                        <label htmlFor={name} className="field-label">{label}</label>
                        <div className="relative">
                          <input id={name} name={name} type={showPasswords[key] ? 'text' : 'password'} className="field pr-11!" value={formData[name]} onChange={handleInputChange} aria-invalid={!!errors[name]} />
                          <button type="button" className="btn btn-ghost btn-icon btn-sm absolute! right-1 top-1" onClick={() => togglePasswordVisibility(key)} aria-label={showPasswords[key] ? 'Hide password' : 'Show password'}>
                            {showPasswords[key] ? <EyeOff size={16} strokeWidth={1.5} /> : <Eye size={16} strokeWidth={1.5} />}
                          </button>
                        </div>
                        {fieldError(name)}
                      </div>
                    ))}
                  </>
                )}

                {activeTab === 'avatar' && (
                  <>
                    <div className="grid grid-cols-2 gap-3">
                      <label>
                        <span className="field-label">Character</span>
                        <input className="field" maxLength={2} value={avatarSettings.character} onChange={handleCharacterChange} />
                      </label>
                      <label>
                        <span className="field-label">Font</span>
                        <select name="font" className="field" value={avatarSettings.font} onChange={handleAvatarSettingChange}>
                          {FONTS.map((f) => <option key={f}>{f}</option>)}
                        </select>
                      </label>
                    </div>
                    <div className="grid grid-cols-2 gap-3">
                      {[['backgroundColor', 'Background'], ['foregroundColor', 'Text color']].map(([name, label]) => (
                        <label key={name}>
                          <span className="field-label">{label}</span>
                          <span className="field flex! items-center gap-2">
                            <input type="color" name={name} value={avatarSettings[name]} onChange={handleAvatarSettingChange} className="h-6 w-8 shrink-0 cursor-pointer bg-transparent" />
                            <span className="font-mono text-mono uppercase">{avatarSettings[name]}</span>
                          </span>
                        </label>
                      ))}
                    </div>
                  </>
                )}
              </motion.div>
            </AnimatePresence>

            {errors.general && <p role="alert" className="field-error mt-4!"><CircleAlert size={16} />{errors.general}</p>}
            {successMessage && <p role="status" className="mt-4 flex gap-2 rounded-lg bg-success-soft p-3 text-caption text-fg"><Check size={16} />{successMessage}</p>}

            <div className="dialog-actions">
              <button type="button" className="btn btn-secondary" onClick={onClose}>Cancel</button>
              <button type="submit" className="btn btn-primary" disabled={isLoading}>{isLoading ? 'Saving…' : 'Save changes'}</button>
            </div>
          </form>
        </div>
      </div>
    </MotionConfig>
  );
};

export default EditProfileModal;