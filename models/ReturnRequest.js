const mongoose = require('mongoose');

const returnRequestSchema = new mongoose.Schema({
  order: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'Order',
    required: true,
  },
  user: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'User',
    required: true,
  },
  reason: {
    type: String,
    required: [true, 'Return reason is required'],
    maxlength: [500, 'Reason cannot exceed 500 characters'],
  },
  status: {
    type: String,
    enum: ['pending', 'approved', 'rejected', 'completed'],
    default: 'pending',
  },
  adminNotes: {
    type: String,
    default: '',
  },
  resolvedAt: {
    type: Date,
  },
}, { timestamps: true });

// One return request per order
returnRequestSchema.index({ order: 1 }, { unique: true });
returnRequestSchema.index({ user: 1 });
returnRequestSchema.index({ status: 1 });

module.exports = mongoose.model('ReturnRequest', returnRequestSchema);
