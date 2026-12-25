/* eslint-disable react-hooks/set-state-in-effect */
import { useState, useEffect } from 'react';
import { motion } from 'framer-motion';
import { CircleAlert, Trash2 } from 'lucide-react';
import bannerImage from '../../assets/delete-section-banner.png'


const DeleteAccountModal = ({ isOpen, onClose, onDeleteAccount }) => {
  const [password, setPassword] = useState('');
  const [isDeleting, setIsDeleting] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    if (!error) return;
    const timer = setTimeout(() => setError(''), 5000);
    return () => clearTimeout(timer);
  }, [error]);
  useEffect(() => {
    if (!isOpen) {
      setPassword('');
      setError('');
      setIsDeleting(false);
    }
  }, [isOpen]);

  const handleSubmit = async () => {
    if (!password.trim()) {
      setError('Password is required');
      return;
    }

    setIsDeleting(true);
    setError('');

    try {
      const result = await onDeleteAccount(password);
      
      if (!result.success) {
        setError(result.message);
        setIsDeleting(false);
      }
    } catch (error) {
      setError('An unexpected error occurred');
      console.error(error);
      setIsDeleting(false);
    }
  };

  const handleKeyPress = (e) => {
    if (e.key === 'Enter' && !isDeleting) {
      handleSubmit();
    }
  };

  if (!isOpen) return null;

  return (
    <motion.div initial={{ opacity: 0, y: 6 }} animate={{ opacity: 1, y: 0 }} className="mx-auto max-w-md space-y-4 p-6">
      <img src={bannerImage} alt="" className="max-h-44 w-full rounded-lg object-cover" />
      <h2 className="text-title-2">Delete your account?</h2>
      <p className="text-body text-fg-muted">We're sad to see you go. This permanently erases your profile, connections and conversations. It can't be undone.</p>
      <label className="block">
        <span className="field-label">Enter your password to confirm</span>
        <input type="password" className="field" autoComplete="current-password" value={password} onChange={(e) => setPassword(e.target.value)} onKeyDown={handleKeyPress} disabled={isDeleting} aria-invalid={!!error} />
      </label>
      {error && <p role="alert" className="field-error"><CircleAlert size={16} />{error}</p>}
      <div className="dialog-actions">
        <button type="button" className="bg-accent p-3 rounded-2xl hover:bg-accent/70 hover:text-text-inverse" onClick={onClose} disabled={isDeleting}>Cancel</button>
        <button type="button" className="bg-danger p-3 rounded-2xl flex items-center gap-2 hover:bg-danger/70" onClick={handleSubmit} disabled={isDeleting}>
          {isDeleting ? <span className="loading loading-spinner loading-xs" /> : <Trash2 size={16} strokeWidth={1.5} />}
          {isDeleting ? 'Deleting…' : 'Delete account'}
        </button>
      </div>
    </motion.div>
  );
};

export default DeleteAccountModal;