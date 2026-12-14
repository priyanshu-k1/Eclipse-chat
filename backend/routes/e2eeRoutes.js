const express = require('express');
const { authenticate, requireActiveDevice } = require('../middleware/authMiddleware');
const e2ee = require('../controllers/e2eeController');

const router = express.Router();
router.use(authenticate);

// Device lifecycle
router.post('/devices', e2ee.registerDevice);
router.post('/devices/bind', e2ee.bindDevice);
router.get('/devices', e2ee.listDevices);
router.post('/devices/:deviceId/approve', e2ee.approveDevice);
router.post('/devices/:deviceId/revoke', requireActiveDevice, e2ee.revokeDevice);

// Prekeys and bundles
router.post('/keys', requireActiveDevice, e2ee.uploadKeys);
router.get('/keys/count', requireActiveDevice, e2ee.keyCount);
router.get('/bundle/:eclipseId', requireActiveDevice, e2ee.getBundle);

// Encrypted root-key backup
router.get('/backup', e2ee.getBackup);
router.put('/backup', requireActiveDevice, e2ee.putBackup);

module.exports = router;
