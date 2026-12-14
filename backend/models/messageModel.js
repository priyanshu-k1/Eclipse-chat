const mongoose = require('mongoose');

const messageSchema = new mongoose.Schema({
  sender: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'User',
    required: true
  },
  receiver: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'User',
    required: true
  },
  // Legacy server-side AES-GCM payload. Only required for pre-E2EE messages.
  content: {
    type: String,
    required: function () { return !this.e2ee; }
  },
  iv: {
    type: String,
    required: function () { return !this.e2ee; }
  },
  authTag: {
    type: String,
    required: function () { return !this.e2ee; }
  },
  // E2EE payload: one ciphertext envelope per recipient device, including the
  // sender's own other devices. The server never sees plaintext.
  e2ee: {
    type: Boolean,
    default: false
  },
  senderDeviceId: {
    type: String
  },
  envelopes: {
    type: [new mongoose.Schema({
      deviceId: { type: String, required: true },
      kind: { type: Number, required: true },   // 0 = prekey (session setup), 1 = normal ratchet message
      body: { type: String, required: true }    // base64 ciphertext
    }, { _id: false })],
    default: undefined
  },
  messageType: {
    type: String,
    enum: ['text', 'file'],
    default: 'text'
  },
  fileMetadata: {
    fileName: String,
    fileSize: Number,
    fileType: String,
    fileUrl: String,
    storagePath: String,
    downloadPermissions: [{
      userId: {
        type: mongoose.Schema.Types.ObjectId,
        ref: 'User'
      },
      status: {
        type: String,
        enum: ['pending', 'granted', 'denied'],
        default: 'pending'
      },
      requestedAt: {
        type: Date,
        default: Date.now
      },
      respondedAt: Date
    }]
  },
  isSavedBySender: {
    type: Boolean,
    default: false
  },
  isSavedByReceiver: {
    type: Boolean,
    default: false
  },
  isSeen: {
    type: Boolean,
    default: false
  },
  seenAt: {
    type: Date
  },
  expiresAt: {
    type: Date,
    index: { expires: 0 }
  }
},
{ timestamps: true });

messageSchema.methods.markAsSeen = async function () {
  if (!this.isSeen) {
    this.isSeen = true;
    this.seenAt = new Date();
    this.expiresAt = new Date(Date.now() + 5 * 60 * 1000);
    await this.save();
  }
};

module.exports = mongoose.model('Message', messageSchema);