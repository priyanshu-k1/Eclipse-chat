const User = require('../models/userModel');

async function findUserByEclipseId(eclipseId) {
  if (typeof eclipseId !== 'string' || !eclipseId) return null;
  return await User.findOne({ eclipseId }).select('_id username displayName eclipseId avatar friends');
}

module.exports = findUserByEclipseId;