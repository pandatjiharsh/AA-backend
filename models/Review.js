const mongoose = require('mongoose');

const reviewSchema = new mongoose.Schema({
  user: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'User',
    required: true,
  },
  product: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'Product',
    required: true,
  },
  rating: {
    type: Number,
    required: [true, 'Rating is required'],
    min: [1, 'Rating must be at least 1'],
    max: [5, 'Rating cannot exceed 5'],
  },
  title: {
    type: String,
    trim: true,
    maxlength: [100, 'Title cannot exceed 100 characters'],
    default: '',
  },
  comment: {
    type: String,
    required: [true, 'Review comment is required'],
    maxlength: [1000, 'Comment cannot exceed 1000 characters'],
  },
  isApproved: {
    type: Boolean,
    default: false,
  },
  isVerifiedPurchase: {
    type: Boolean,
    default: false,
  },
}, { timestamps: true });

// One review per user per product
reviewSchema.index({ user: 1, product: 1 }, { unique: true });
reviewSchema.index({ product: 1, isApproved: 1 });

// Update product ratings after save
reviewSchema.post('save', async function () {
  await updateProductRatings(this.product);
});

// Mongoose 8: document .remove() was removed; deleteOne() fires this hook
reviewSchema.post('deleteOne', { document: true, query: false }, async function () {
  await updateProductRatings(this.product);
});

// Also recompute when a review is approved/unapproved via findOneAndUpdate
reviewSchema.post('findOneAndUpdate', async function (doc) {
  if (doc) await updateProductRatings(doc.product);
});

async function updateProductRatings(productId) {
  const Product = mongoose.model('Product');
  const Review = mongoose.model('Review');
  const stats = await Review.aggregate([
    { $match: { product: productId, isApproved: true } },
    { $group: { _id: '$product', avgRating: { $avg: '$rating' }, count: { $sum: 1 } } },
  ]);
  if (stats.length > 0) {
    await Product.findByIdAndUpdate(productId, {
      'ratings.average': Math.round(stats[0].avgRating * 10) / 10,
      'ratings.count': stats[0].count,
    });
  } else {
    await Product.findByIdAndUpdate(productId, { 'ratings.average': 0, 'ratings.count': 0 });
  }
}

reviewSchema.statics.updateProductRatings = updateProductRatings;

module.exports = mongoose.model('Review', reviewSchema);
