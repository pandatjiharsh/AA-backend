const Review = require('../models/Review');
const Order = require('../models/Order');
const { sendSuccess, sendError, sendPaginated } = require('../utils/response');

// @POST /api/reviews
const createReview = async (req, res, next) => {
  try {
    const { productId, rating, title, comment } = req.body;
    const existing = await Review.findOne({ user: req.user._id, product: productId });
    if (existing) return sendError(res, 400, 'You have already reviewed this product');
    // Check if user has purchased this product
    const purchased = await Order.findOne({ user: req.user._id, 'items.product': productId, orderStatus: 'delivered' });
    const review = await Review.create({
      user: req.user._id,
      product: productId,
      rating,
      title,
      comment,
      isVerifiedPurchase: !!purchased,
      isApproved: false,
    });
    await review.populate('user', 'name avatar');
    return sendSuccess(res, 201, 'Review submitted and pending approval', { review });
  } catch (error) { next(error); }
};

// @PUT /api/reviews/:id
const updateReview = async (req, res, next) => {
  try {
    const { rating, title, comment } = req.body;
    const review = await Review.findOne({ _id: req.params.id, user: req.user._id });
    if (!review) return sendError(res, 404, 'Review not found or not yours');
    review.rating = rating || review.rating;
    review.title = title || review.title;
    review.comment = comment || review.comment;
    review.isApproved = false; // Re-approval needed after edit
    await review.save();
    return sendSuccess(res, 200, 'Review updated', { review });
  } catch (error) { next(error); }
};

// @DELETE /api/reviews/:id
const deleteReview = async (req, res, next) => {
  try {
    const review = await Review.findOne({ _id: req.params.id, user: req.user._id });
    if (!review) return sendError(res, 404, 'Review not found or not yours');
    await review.deleteOne();
    return sendSuccess(res, 200, 'Review deleted');
  } catch (error) { next(error); }
};

// @GET /api/reviews/product/:productId
const getProductReviews = async (req, res, next) => {
  try {
    const { page = 1, limit = 10 } = req.query;
    const skip = (Number(page) - 1) * Number(limit);
    const query = { product: req.params.productId, isApproved: true };
    const [reviews, total] = await Promise.all([
      Review.find(query).populate('user', 'name avatar').sort({ createdAt: -1 }).skip(skip).limit(Number(limit)),
      Review.countDocuments(query),
    ]);
    return sendPaginated(res, reviews, total, page, limit, 'Reviews fetched');
  } catch (error) { next(error); }
};

// @GET /api/reviews — Admin: all pending reviews
const getAllReviews = async (req, res, next) => {
  try {
    const { page = 1, limit = 20, approved } = req.query;
    const query = approved !== undefined ? { isApproved: approved === 'true' } : {};
    const skip = (Number(page) - 1) * Number(limit);
    const [reviews, total] = await Promise.all([
      Review.find(query).populate('user', 'name email').populate('product', 'name').sort({ createdAt: -1 }).skip(skip).limit(Number(limit)),
      Review.countDocuments(query),
    ]);
    return sendPaginated(res, reviews, total, page, limit, 'Reviews fetched');
  } catch (error) { next(error); }
};

// @PUT /api/reviews/:id/approve — Admin
const approveReview = async (req, res, next) => {
  try {
    const { isApproved } = req.body;
    const review = await Review.findByIdAndUpdate(req.params.id, { isApproved }, { new: true });
    if (!review) return sendError(res, 404, 'Review not found');
    // Manually trigger rating recalculation (findByIdAndUpdate skips post-save hooks)
    await Review.updateProductRatings(review.product);
    return sendSuccess(res, 200, `Review ${isApproved ? 'approved' : 'rejected'}`, { review });
  } catch (error) { next(error); }
};

module.exports = { createReview, updateReview, deleteReview, getProductReviews, getAllReviews, approveReview };
