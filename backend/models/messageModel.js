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
  content: {
    type: String,
    required: function () { return !this.e2ee && !this.deletedAt; }
  },
  iv: {
    type: String,
    required: function () { return !this.e2ee && !this.deletedAt; }
  },
  authTag: {
    type: String,
    required: function () { return !this.e2ee && !this.deletedAt; }
  },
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
      kind: { type: Number, required: true },
      body: { type: String, required: true }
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
  // One per user. The emoji is inside the encrypted envelopes.
  reactions: {
    type: [new mongoose.Schema({
      userId: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
      rev: { type: String, required: true },
      senderDeviceId: { type: String, required: true },
      envelopes: [new mongoose.Schema({
        deviceId: { type: String, required: true },
        kind: { type: Number, required: true },
        body: { type: String, required: true }
      }, { _id: false })]
    }, { _id: false })],
    default: undefined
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
  },
  // Set when the sender deletes for everyone; the content is removed at the same time.
  deletedAt: {
    type: Date
  },
  // Users who chose "delete for me".
  deletedFor: [{
    type: mongoose.Schema.Types.ObjectId,
    ref: 'User'
  }]
},
{ timestamps: true });

messageSchema.index({ 'envelopes.deviceId': 1, createdAt: 1 });

messageSchema.methods.markAsSeen = async function () {
  if (!this.isSeen) {
    this.isSeen = true;
    this.seenAt = new Date();
    this.expiresAt = new Date(Date.now() + 5 * 60 * 1000);
    await this.save();
  }
};

module.exports = mongoose.model('Message', messageSchema);