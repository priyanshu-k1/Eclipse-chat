const mongoose = require('mongoose');

// Client-encrypted backup of the account root key.
// The server only ever stores ciphertext; the recovery code never leaves the client.
const keyBackupSchema = new mongoose.Schema(
  {
    userId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
      unique: true
    },
    blob: { type: String, required: true },
    version: { type: Number, default: 1 }
  },
  { timestamps: true }
);

module.exports = mongoose.model('KeyBackup', keyBackupSchema);
