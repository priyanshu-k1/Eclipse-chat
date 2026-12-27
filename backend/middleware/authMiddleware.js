const jwt = require('jsonwebtoken');
const User = require('../models/userModel');
const Device = require('../models/deviceModel');
const { hashToken } = require('../utils/e2eeSessions');

const authenticate = async (req, res, next) => {
  try {
    const token = req.header('Authorization')?.replace('Bearer ', '');
    
    if (!token) {
      return res.status(401).json({ message: 'No token provided' });
    }

    const decoded = jwt.verify(token, process.env.JWT_SECRET);
    const user = await User.findOne({ 
      _id: decoded.id,
      'tokens.token': token 
    }).select('-password');
    
    if (!user) {
      if (await Device.exists({ userId: decoded.id, revokedTokenHashes: hashToken(token) })) {
        return res.status(401).json({ message: 'This device was removed from your account.', type: 'device_revoked' });
      }
      return res.status(401).json({ message: 'Authentication failed' });
    }

    req.user = user;
    req.avatar = user.avatar;
    req.token = token;
    req.deviceId = user.tokens.find((t) => t.token === token)?.deviceId || null;
    next();
  } catch (error) {
    console.error('Authentication error:', error);
    res.status(401).json({ message: 'Please authenticate.' });
  }
};



const requireActiveDevice = async (req, res, next) => {
  try {
    if (!req.deviceId) {
      return res.status(403).json({ message: 'This session has no device. Register or bind one first.', type: 'device_required' });
    }
    const device = await Device.findOne({ userId: req.user._id, deviceId: req.deviceId, status: 'active' });
    if (!device) {
      return res.status(403).json({ message: 'This device has not been approved yet.', type: 'device_not_active' });
    }
    req.device = device;
    next();
  } catch (error) {
    console.error('Device check error:', error);
    res.status(500).json({ message: 'Failed to verify device' });
  }
};

module.exports = { authenticate, requireActiveDevice };