const mongoose = require('mongoose');

// Single-use Olm one-time keys. Claimed atomically with findOneAndDelete,
// so a key can only ever be handed out once.
const oneTimeKeySchema = new mongoose.Schema(
  {
    userId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
      index: true
    },
    deviceId: { type: String, required: true, index: true },
    keyId: { type: String, required: true, maxlength: 64 },
    key: { type: String, required: true }
  },
  { timestamps: true }
);

oneTimeKeySchema.index({ deviceId: 1, keyId: 1 }, { unique: true });

module.exports = mongoose.model('OneTimeKey', oneTimeKeySchema);
