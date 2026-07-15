const express = require('express');
const router = express.Router();
const { getProducts, getProduct, getProductBySlug, createProduct, updateProduct, deleteProduct, getFeaturedProducts } = require('../controllers/productController');
const { protect, isAdmin } = require('../middleware/auth');

router.get('/', getProducts);
router.get('/featured', getFeaturedProducts);
router.get('/slug/:slug', getProductBySlug);
router.get('/:id', getProduct);
router.post('/', protect, isAdmin, createProduct);
router.put('/:id', protect, isAdmin, updateProduct);
router.delete('/:id', protect, isAdmin, deleteProduct);

module.exports = router;
