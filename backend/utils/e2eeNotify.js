const User = require('../models/userModel');
const Orbit = require('../models/orbitModel');
const { getSocketIO } = require('../socket/socketHandler');

const WINDOW_MS = 3000;
const windows = new Map();

const send = (contactId, eclipseId) => {
  const key = `${contactId}:${eclipseId}`;
  const open = windows.get(key);
  if (open) {
    open.again = true;
    return;
  }

  const io = getSocketIO();
  if (!io) return;
  io.to(`user_${contactId}`).emit('contact_devices_changed', { eclipseId, at: new Date() });

  const entry = { again: false };
  windows.set(key, entry);
  const timer = setTimeout(() => {
    windows.delete(key);
    if (entry.again) send(contactId, eclipseId);
  }, WINDOW_MS);
  timer.unref?.();
};

const notifyContacts = async (user) => {
  try {
    const orbits = await Orbit.find({
      status: 'accepted',
      $or: [{ senderId: user._id }, { receiverId: user._id }]
    }).select('senderId receiverId');
    if (!orbits.length) return;

    const ids = orbits.map((o) => (String(o.senderId) === String(user._id) ? o.receiverId : o.senderId));
    const contacts = await User.find({ _id: { $in: ids } }).select('eclipseId');
    contacts.forEach((contact) => send(contact.eclipseId, user.eclipseId));
  } catch (error) {
    console.error('Error notifying contacts:', error);
  }
};

module.exports = { notifyContacts };
