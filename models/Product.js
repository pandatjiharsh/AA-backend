const mongoose = require('mongoose');

const productSchema = new mongoose.Schema({
  name: {
    type: String,
    required: [true, 'Product name is required'],
    trim: true,
    maxlength: [200, 'Name cannot exceed 200 characters'],
  },
  slug: {
    type: String,
    unique: true,
    lowercase: true,
  },
  description: {
    type: String,
    required: [true, 'Description is required'],
  },
  shortDescription: {
    type: String,
    maxlength: [500, 'Short description cannot exceed 500 characters'],
  },
  price: {
    type: Number,
    required: [true, 'Price is required'],
    min: [0, 'Price cannot be negative'],
  },
  discountPrice: {
    type: Number,
    default: 0,
    min: [0, 'Discount price cannot be negative'],
  },
  images: [
    {
      url: { type: String, required: true },
      alt: { type: String, default: '' },
    },
  ],
  category: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'Category',
    required: [true, 'Category is required'],
  },
  stock: {
    type: Number,
    required: [true, 'Stock is required'],
    min: [0, 'Stock cannot be negative'],
    default: 0,
  },
  lowStockThreshold: {
    type: Number,
    default: 10,
  },

  // Medical Compliance Fields
  prescriptionRequired: {
    type: Boolean,
    default: false,
  },
  manufacturer: {
    name: { type: String, required: [true, 'Manufacturer name is required'] },
    address: { type: String },
    licenseNo: { type: String },
  },
  batchNumber: {
    type: String,
    required: [true, 'Batch number is required'],
  },
  expiryDate: {
    type: Date,
    required: [true, 'Expiry date is required'],
  },
  manufacturingDate: {
    type: Date,
    required: [true, 'Manufacturing date is required'],
  },
  dosageInstructions: {
    type: String,
    required: [true, 'Dosage instructions are required'],
  },
  ingredients: [
    {
      name: { type: String },
      quantity: { type: String },
    },
  ],
  sideEffects: {
    type: String,
    default: 'No known side effects when taken as directed.',
  },
  storageInstructions: {
    type: String,
    default: 'Store in a cool, dry place away from direct sunlight.',
  },
  disclaimer: {
    type: String,
    default: 'This product is not intended to diagnose, treat, cure, or prevent any disease. Consult a qualified Ayurvedic practitioner before use.',
  },

  // Tax
  gstPercentage: {
    type: Number,
    default: 12,
    min: 0,
    max: 28,
  },
  hsnCode: {
    type: String,
    default: '',
  },

  // Status
  featured: {
    type: Boolean,
    default: false,
  },
  isActive: {
    type: Boolean,
    default: true,
  },

  // Ratings (denormalized for performance)
  ratings: {
    average: { type: Number, default: 0, min: 0, max: 5 },
    count: { type: Number, default: 0 },
  },

  weight: { type: String, default: '' },
  unit: { type: String, default: 'piece' },
}, { timestamps: true });

// Indexes
productSchema.index({ name: 'text', description: 'text' });
productSchema.index({ category: 1 });
productSchema.index({ price: 1 });
productSchema.index({ featured: 1 });

module.exports = mongoose.model('Product', productSchema);
