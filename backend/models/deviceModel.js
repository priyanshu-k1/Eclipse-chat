const mongoose = require('mongoose');

const deviceSchema = new mongoose.Schema(
  {
    userId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
      index: true
    },
    deviceId: {
      type: String,
      required: true,
      unique: true
    },
    name: {
      type: String,
      default: 'Unknown device',
      trim: true,
      maxlength: 100
    },
    identityKey: { type: String, required: true },  
    signingKey: { type: String, required: true },   
    fallbackKey: {
      type: new mongoose.Schema({ keyId: String, key: String }, { _id: false }),
      default: undefined
    },
    rootSignature: { type: String },
    isPrimary: { type: Boolean, default: false },
    status: {
      type: String,
      enum: ['pending', 'active', 'revoked'],
      default: 'pending'
    },
    approvedAt: Date,
    revokedAt: Date,
    lastSeenAt: Date,
    handover: {
      type: new mongoose.Schema({ fromDeviceId: String, kind: Number, body: String, expiresAt: Date }, { _id: false }),
      default: undefined
    },
    dropRoot: { type: Boolean, default: false },
    reapproval: { type: Boolean, default: false },
    reapproveUntil: Date,
    revokedTokenHashes: { type: [String], default: undefined, select: false },
    expiresAt: {
      type: Date,
      index: { expires: 0 }
    }
  },
  { timestamps: true }
);

deviceSchema.index({ userId: 1, status: 1 });

module.exports = mongoose.model('Device', deviceSchema);