const express = require('express');
const { authenticate, requireActiveDevice } = require('../middleware/authMiddleware');
const e2ee = require('../controllers/e2eeController');

const router = express.Router();
router.use(authenticate);

router.post('/devices', e2ee.registerDevice);
router.post('/devices/bind', e2ee.bindDevice);
router.get('/devices', e2ee.listDevices);
router.post('/devices/rerequest', e2ee.rerequestApproval);
router.post('/rotate', e2ee.replaceKeys);
router.post('/devices/root-dropped', requireActiveDevice, e2ee.confirmRootDropped);
router.post('/devices/:deviceId/handover', requireActiveDevice, e2ee.startHandover);
router.post('/devices/:deviceId/approve', e2ee.approveDevice);
router.post('/devices/:deviceId/promote', requireActiveDevice, e2ee.promoteDevice);
router.post('/devices/:deviceId/revoke', requireActiveDevice, e2ee.revokeDevice);

router.post('/keys', requireActiveDevice, e2ee.uploadKeys);
router.get('/keys/count', requireActiveDevice, e2ee.keyCount);
router.get('/bundle/:eclipseId', requireActiveDevice, e2ee.getBundle);
router.get('/contact/:eclipseId', requireActiveDevice, e2ee.getContact);

router.get('/backup', e2ee.getBackup);
router.put('/backup', requireActiveDevice, e2ee.putBackup);

module.exports = router;