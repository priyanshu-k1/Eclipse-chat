const express = require('express');
const router = express.Router();
const { authenticate, requireActiveDevice } = require('../middleware/authMiddleware');
const {sendMessage,
    getInbox,
    ackMessages,
    getConversation,
    getAllConversations,
    saveMessage,
    unsaveMessage,
    acceptOrbit,
    denyOrbit,
    requestDownloadPermission,
    respondToDownloadRequest,
    downloadFile,
    deleteMessage,
    setReaction,
    removeReaction
} = require('../controllers/messagecontroller');

router.post('/send', authenticate, requireActiveDevice, sendMessage);
router.get('/inbox', authenticate, requireActiveDevice, getInbox);
router.post('/ack', authenticate, requireActiveDevice, ackMessages);
router.get('/conversation/:eclipseId', authenticate, requireActiveDevice, getConversation);
router.get('/conversations', authenticate,getAllConversations);
router.patch('/save/:messageId', authenticate,saveMessage);
router.patch('/unsave/:messageId', authenticate,unsaveMessage);
router.post('/orbits/accept', authenticate,acceptOrbit);
router.post('/orbits/deny', authenticate,denyOrbit);
router.post('/download/request/:messageId', authenticate,requestDownloadPermission);
router.post('/download/respond/:messageId', authenticate,respondToDownloadRequest);
router.get('/download/:messageId', authenticate,downloadFile);
router.put('/:messageId/reaction', authenticate, requireActiveDevice, setReaction);
router.delete('/:messageId/reaction', authenticate, requireActiveDevice, removeReaction);
router.delete('/:messageId', authenticate, requireActiveDevice, deleteMessage);

module.exports = router;