const express = require('express');
const router = express.Router();
const { createOrder, getMyOrders, getOrder, getAllOrders, updateOrderStatus, cancelOrder, submitPaymentProof, verifyPayment } = require('../controllers/orderController');
const { protect, isAdmin } = require('../middleware/auth');

router.use(protect);
router.post('/', createOrder);
router.get('/my', getMyOrders);
router.get('/all', isAdmin, getAllOrders);
router.get('/:id', getOrder);
router.put('/:id/status', isAdmin, updateOrderStatus);
router.put('/:id/cancel', cancelOrder);
router.put('/:id/payment-proof', submitPaymentProof);
router.put('/:id/verify-payment', isAdmin, verifyPayment);

module.exports = router;
