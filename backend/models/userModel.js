const mongoose = require("mongoose");

const userSchema = new mongoose.Schema(
  {
    username: {
      type: String,
      required: [true, "Username is required"],
      unique: true,
      trim: true,
      lowercase: true,
      minlength: [3, "Username must be at least 3 characters long"],
      maxlength: [20, "Username cannot exceed 20 characters"],
    },
    eclipseId: {
      type: String,
      unique: true,
    },
    displayName: {
      type: String,
      default: "",
      trim: true,
      maxlength: [50, "Display name cannot exceed 50 characters"],
    },
    avatar: {
      type: String,
      default: "",
    },
    email: {
      type: String,
      unique: true,
      sparse: true,
      lowercase: true,
      trim: true,
      validate: {
        validator: function (email) {
          if (!email) return true;
          return /^[\w-\.]+@([\w-]+\.)+[\w-]{2,4}$/.test(email);
        },
        message: "Please provide a valid email address",
      },
    },
    password: {
      type: String,
      required: [true, "Password is required"],
      minlength: [6, "Password must be at least 6 characters long"],
    },
    friends: [
      {
        type: mongoose.Schema.Types.ObjectId,
        ref: "User",
      },
    ],
    // End-to-end encryption: public half of the account root key (Ed25519, base64).
    // Pinned by the first device; contacts verify every device key against it.
    rootKey: { type: String, default: null },
    rootKeyVersion: { type: Number, default: 0 },
    tokens: [
      {
        token: { type: String, required: true },
        userAgent: { type: String },
        device: { type: String },
        // Set once this session is bound to an E2EE device (see e2eeController.bindDevice)
        deviceId: { type: String },
        createdAt: { type: Date, default: Date.now },
      },
    ],
  },
  {
    timestamps: true,
    toJSON: {
      transform: function (doc, ret) {
        delete ret.password;
        delete ret.tokens;
        return ret;
      },
    },
  }
);

userSchema.pre("save", function (next) {
  if (!this.eclipseId) {
    this.eclipseId = Math.random().toString(36).substring(2, 10).toUpperCase();
  }
  next();
});

module.exports = mongoose.model("User", userSchema);
