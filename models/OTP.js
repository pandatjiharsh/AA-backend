const mongoose = require('mongoose');

const otpSchema = new mongoose.Schema({
  identifier: {
    type: String,
    required: [true, 'Identifier (email or mobile) is required'],
    lowercase: true,
    trim: true,
  },
  otp: {
    type: String,
    required: true,
  },
  type: {
    type: String,
    enum: ['register', 'login', 'reset', 'verify'],
    required: true,
  },
  attempts: {
    type: Number,
    default: 0,
    max: [5, 'Maximum OTP attempts exceeded'],
  },
  expiresAt: {
    type: Date,
    required: true,
    index: { expireAfterSeconds: 0 }, // TTL index — auto delete when expired
  },
}, { timestamps: true });

otpSchema.index({ identifier: 1, type: 1 });

module.exports = mongoose.model('OTP', otpSchema);
