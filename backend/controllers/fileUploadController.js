const crypto = require('crypto');
const path = require('path');
const { supabase, BUCKET, isOwnPath, signFileMetadata } = require('../config/supabase');
const Message = require('../models/messageModel');
const { encryptMessage } = require('../micro-service/encryptionService');
const findUserByEclipseId = require('../utils/findUserByEclipseId');
const { generateRoomId, checkOrbit } = require('./messagecontroller');

const MAX_FILE_SIZE = 50 * 1024 * 1024;
const MAX_FILES = 10;

const generateUniqueFileName = (originalName) => {
  const extension = path.extname(originalName);
  const name = path.basename(originalName, extension).replace(/[^a-zA-Z0-9_-]/g, '_').slice(0, 80);
  const safeExtension = extension.replace(/[^a-zA-Z0-9.]/g, '');
  return `${name}_${Date.now()}_${crypto.randomBytes(8).toString('hex')}${safeExtension}`;
};

const storeFile = async (file, eclipseId) => {
  if (file.size > MAX_FILE_SIZE) {
    throw Object.assign(new Error('File size exceeds 50MB limit'), { status: 400 });
  }

  const storagePath = `messages/${eclipseId}/${generateUniqueFileName(file.originalname)}`;
  const { error } = await supabase.storage
    .from(BUCKET)
    .upload(storagePath, file.buffer, {
      contentType: file.mimetype,
      cacheControl: '3600',
      upsert: false
    });

  if (error) {
    console.error('Supabase upload error:', error);
    throw new Error('Failed to upload file to storage');
  }

  const metadata = {
    fileName: file.originalname,
    fileSize: file.size,
    fileType: file.mimetype,
    storagePath
  };
  const signed = await signFileMetadata(metadata, eclipseId);

  return { ...metadata, fileUrl: signed.fileUrl };
};

const uploadFile = async (req, res) => {
  try {
    if (!req.file) {
      return res.status(400).json({ type: 'validation_error', message: 'No file uploaded' });
    }

    const data = await storeFile(req.file, req.user.eclipseId);
    res.status(200).json({ type: 'success', message: 'File uploaded successfully', data });
  } catch (error) {
    console.error('Error uploading file:', error);
    res.status(error.status || 500).json({
      type: error.status ? 'validation_error' : 'error',
      message: error.status ? error.message : 'Failed to upload file'
    });
  }
};

const uploadMultipleFiles = async (req, res) => {
  if (!req.files || req.files.length === 0) {
    return res.status(400).json({ type: 'validation_error', message: 'No files uploaded' });
  }

  const uploadedFiles = [];
  const errors = [];

  for (const file of req.files) {
    try {
      uploadedFiles.push(await storeFile(file, req.user.eclipseId));
    } catch (error) {
      console.error('Error processing file:', error);
      errors.push({ fileName: file.originalname, error: error.message });
    }
  }

  res.status(200).json({
    type: 'success',
    message: `Successfully uploaded ${uploadedFiles.length} file(s)`,
    data: { uploadedFiles, errors: errors.length > 0 ? errors : undefined }
  });
};

const sendFiles = async (req, res) => {
  try {
    const { recipientEclipseId, files } = req.body;

    if (!recipientEclipseId) {
      return res.status(400).json({ type: 'validation_error', message: 'Recipient Eclipse ID is required' });
    }

    if (!Array.isArray(files) || files.length === 0 || files.length > MAX_FILES) {
      return res.status(400).json({ type: 'validation_error', message: `Send between 1 and ${MAX_FILES} files` });
    }

    if (!files.every((file) => isOwnPath(file?.storagePath, req.user.eclipseId))) {
      return res.status(403).json({ type: 'authorization_error', message: 'You can only send your own files' });
    }

    const recipient = await findUserByEclipseId(recipientEclipseId);
    if (!recipient) {
      return res.status(404).json({ type: 'user_not_found', message: 'Recipient not found' });
    }

    const denial = await checkOrbit(req.user, recipient, files.length);
    if (denial) {
      return res.status(403).json(denial);
    }

    const io = req.app.get('io');
    const sentMessages = [];

    for (const fileData of files) {
      try {
        const fileContent = `${fileData.fileType}: ${fileData.fileName}`;
        const { iv, encryptedData, authTag } = encryptMessage(fileContent);

        const message = new Message({
          sender: req.user._id,
          receiver: recipient._id,
          content: encryptedData,
          iv,
          authTag,
          messageType: 'file',
          fileMetadata: {
            fileName: fileData.fileName,
            fileSize: fileData.fileSize,
            fileType: fileData.fileType,
            storagePath: fileData.storagePath
          },
          expiresAt: null
        });

        await message.save();
        await message.populate('sender', 'username displayName avatar eclipseId');
        await message.populate('receiver', 'username displayName avatar eclipseId');

        if (io) {
          const messageData = {
            id: message._id,
            content: fileContent,
            sender: message.sender,
            receiver: message.receiver,
            timestamp: message.createdAt,
            messageType: 'file',
            fileMetadata: await signFileMetadata(message.fileMetadata, req.user.eclipseId),
            expiresAt: message.expiresAt,
            isSavedBySender: message.isSavedBySender,
            isSavedByReceiver: message.isSavedByReceiver,
            isSeen: message.isSeen,
            seenAt: message.seenAt
          };

          io.to(generateRoomId(req.user.eclipseId, recipientEclipseId))
            .to(`user_${recipientEclipseId}`)
            .emit('receive_message', messageData);
        }

        sentMessages.push({
          messageId: message._id,
          fileName: fileData.fileName,
          timestamp: message.createdAt
        });
      } catch (error) {
        console.error('Error sending file message:', error);
      }
    }

    res.status(200).json({
      type: 'success',
      message: `Successfully sent ${sentMessages.length} file(s)`,
      data: { sentMessages }
    });
  } catch (error) {
    console.error('Error sending files:', error);
    res.status(500).json({ type: 'error', message: 'Failed to send files' });
  }
};

const deleteFile = async (req, res) => {
  try {
    const message = await Message.findById(req.params.messageId);
    if (!message) {
      return res.status(404).json({ type: 'error', message: 'Message not found' });
    }

    if (message.sender.toString() !== req.user._id.toString()) {
      return res.status(403).json({ type: 'authorization_error', message: 'You can only delete your own files' });
    }

    const storagePath = message.fileMetadata?.storagePath;
    if (isOwnPath(storagePath, req.user.eclipseId)) {
      const stillUsed = await Message.exists({
        _id: { $ne: message._id },
        'fileMetadata.storagePath': storagePath
      });

      if (!stillUsed) {
        const { error } = await supabase.storage.from(BUCKET).remove([storagePath]);
        if (error) {
          console.error('Error deleting file from storage:', error);
        }
      }
    }

    await message.deleteOne();
    res.status(200).json({ type: 'success', message: 'File deleted successfully' });
  } catch (error) {
    console.error('Error deleting file:', error);
    res.status(500).json({ type: 'error', message: 'Failed to delete file' });
  }
};

module.exports = {
  uploadFile,
  uploadMultipleFiles,
  sendFiles,
  deleteFile
};