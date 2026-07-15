const express = require('express');
const router = express.Router();
const { createReview, updateReview, deleteReview, getProductReviews, getAllReviews, approveReview } = require('../controllers/reviewController');
const { protect, isAdmin } = require('../middleware/auth');

router.get('/product/:productId', getProductReviews);
router.get('/', protect, isAdmin, getAllReviews);
router.post('/', protect, createReview);
router.put('/:id', protect, updateReview);
router.delete('/:id', protect, deleteReview);
router.put('/:id/approve', protect, isAdmin, approveReview);

module.exports = router;
