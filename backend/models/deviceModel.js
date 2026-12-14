const mongoose = require('mongoose');

// One document per linked device (not per login session).
// All keys are public keys in Olm-style unpadded standard base64.
const deviceSchema = new mongoose.Schema(
  {
    userId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
      index: true
    },
    // Server-generated UUID. Used for socket rooms and message envelopes.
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
    identityKey: { type: String, required: true },  // Curve25519 (Olm identity)
    signingKey: { type: String, required: true },   // Ed25519 (Olm signing)
    // Last-resort key used when the device has no one-time keys left.
    fallbackKey: {
      type: new mongoose.Schema({ keyId: String, key: String }, { _id: false }),
      default: undefined
    },
    // Root-key signature over this device's keys. Present once the device is approved.
    rootSignature: { type: String },
    isPrimary: { type: Boolean, default: false },
    // pending: registered but not approved yet (cannot send/receive)
    // active:  approved by the root key
    // revoked: removed; keys are burned and cannot be reused
    status: {
      type: String,
      enum: ['pending', 'active', 'revoked'],
      default: 'pending'
    },
    approvedAt: Date,
    revokedAt: Date,
    lastSeenAt: Date,
    // Only set while pending: unapproved devices delete themselves (TTL).
    expiresAt: {
      type: Date,
      index: { expires: 0 }
    }
  },
  { timestamps: true }
);

deviceSchema.index({ userId: 1, status: 1 });

module.exports = mongoose.model('Device', deviceSchema);
