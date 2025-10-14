const express = require('express');
const router = express.Router();
const { authenticate } = require('../middleware/authMiddleware');
const {sendMessage,
    getConversation,
    getAllConversations,
    saveMessage,
    unsaveMessage,
    acceptOrbit,
    denyOrbit,
    requestDownloadPermission,
    respondToDownloadRequest,
    downloadFile
} = require('../controllers/messagecontroller');

router.post('/send', authenticate,sendMessage);
router.get('/conversation/:eclipseId', authenticate,getConversation);
router.get('/conversations', authenticate,getAllConversations);
router.patch('/save/:messageId', authenticate,saveMessage);
router.patch('/unsave/:messageId', authenticate,unsaveMessage);
router.post('/orbits/accept', authenticate,acceptOrbit);
router.post('/orbits/deny', authenticate,denyOrbit);
router.post('/download/request/:messageId', authenticate,requestDownloadPermission);
router.post('/download/respond/:messageId', authenticate,respondToDownloadRequest);
router.get('/download/:messageId', authenticate,downloadFile);

module.exports = router;