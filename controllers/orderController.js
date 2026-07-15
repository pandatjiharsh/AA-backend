const Order = require('../models/Order');
const Cart = require('../models/Cart');
const Product = require('../models/Product');
const Coupon = require('../models/Coupon');
const User = require('../models/User');
const { sendSuccess, sendError, sendPaginated } = require('../utils/response');
const { sendOrderConfirmationEmail } = require('../services/emailService');

// @POST /api/orders — create order from cart
const createOrder = async (req, res, next) => {
  try {
    const { addressId, paymentMethod = 'cod', notes } = req.body;
    const Address = require('../models/Address');
    const address = await Address.findOne({ _id: addressId, user: req.user._id });
    if (!address) return sendError(res, 404, 'Shipping address not found');
    const cart = await Cart.findOne({ user: req.user._id }).populate('items.product');
    if (!cart || cart.items.length === 0) return sendError(res, 400, 'Your cart is empty');

    // Validate stock
    for (const item of cart.items) {
      if (!item.product || !item.product.isActive) return sendError(res, 400, `Product "${item.product?.name}" is no longer available`);
      if (item.product.stock < item.quantity) return sendError(res, 400, `Insufficient stock for "${item.product.name}"`);
    }

    const items = cart.items.map((i) => ({
      product: i.product._id,
      name: i.product.name,
      image: i.product.images[0]?.url || '',
      price: i.price,
      quantity: i.quantity,
      gstPercentage: i.product.gstPercentage,
    }));
    const subtotal = items.reduce((acc, i) => acc + i.price * i.quantity, 0);
    const taxAmount = items.reduce((acc, i) => acc + (i.price * i.quantity * i.gstPercentage) / 100, 0);
    const shippingCharges = subtotal > 499 ? 0 : 50;
    const couponDiscount = cart.couponDiscount || 0;
    const totalAmount = Math.round(subtotal + taxAmount + shippingCharges - couponDiscount);

    const order = await Order.create({
      user: req.user._id,
      items,
      shippingAddress: { fullName: address.fullName, phone: address.phone, addressLine1: address.addressLine1, addressLine2: address.addressLine2, city: address.city, state: address.state, pincode: address.pincode },
      subtotal: Math.round(subtotal),
      taxAmount: Math.round(taxAmount),
      shippingCharges,
      couponDiscount,
      totalAmount,
      couponCode: cart.couponCode || '',
      paymentMethod,
      notes,
    });

    // Deduct stock
    for (const item of cart.items) {
      await Product.findByIdAndUpdate(item.product._id, { $inc: { stock: -item.quantity } });
    }

    // Mark coupon as used
    if (cart.couponCode) {
      await Coupon.findOneAndUpdate({ code: cart.couponCode }, { $inc: { usedCount: 1 }, $push: { usedBy: req.user._id } });
    }

    // Clear the cart
    await Cart.findOneAndUpdate({ user: req.user._id }, { items: [], couponCode: null, couponDiscount: 0 });

    // Send confirmation email (non-blocking)
    const user = await User.findById(req.user._id);
    sendOrderConfirmationEmail(user.email, order, user.name).catch(console.error);

    return sendSuccess(res, 201, 'Order placed successfully', { order });
  } catch (error) { next(error); }
};

// @GET /api/orders/my — user's own orders
const getMyOrders = async (req, res, next) => {
  try {
    const { page = 1, limit = 10 } = req.query;
    const skip = (Number(page) - 1) * Number(limit);
    const [orders, total] = await Promise.all([
      Order.find({ user: req.user._id }).sort({ createdAt: -1 }).skip(skip).limit(Number(limit)),
      Order.countDocuments({ user: req.user._id }),
    ]);
    return sendPaginated(res, orders, total, page, limit, 'Orders fetched');
  } catch (error) { next(error); }
};

// @GET /api/orders/:id
const getOrder = async (req, res, next) => {
  try {
    const order = await Order.findOne({ _id: req.params.id, user: req.user._id });
    if (!order) return sendError(res, 404, 'Order not found');
    return sendSuccess(res, 200, 'Order fetched', { order });
  } catch (error) { next(error); }
};

// @GET /api/orders — Admin: all orders
const getAllOrders = async (req, res, next) => {
  try {
    const { page = 1, limit = 20, status } = req.query;
    const query = status ? { orderStatus: status } : {};
    const skip = (Number(page) - 1) * Number(limit);
    const [orders, total] = await Promise.all([
      Order.find(query).populate('user', 'name email mobile').sort({ createdAt: -1 }).skip(skip).limit(Number(limit)),
      Order.countDocuments(query),
    ]);
    return sendPaginated(res, orders, total, page, limit, 'All orders fetched');
  } catch (error) { next(error); }
};

// Valid status transitions
const VALID_TRANSITIONS = {
  placed: ['confirmed', 'cancelled'],
  confirmed: ['packed', 'cancelled'],
  packed: ['shipped', 'cancelled'],
  shipped: ['out_for_delivery'],
  out_for_delivery: ['delivered'],
  delivered: [], // terminal
  cancelled: [], // terminal
};

// @PUT /api/orders/:id/status — Admin
const updateOrderStatus = async (req, res, next) => {
  try {
    const { status, paymentStatus } = req.body;
    const order = await Order.findById(req.params.id);
    if (!order) return sendError(res, 404, 'Order not found');

    if (status) {
      const allowed = VALID_TRANSITIONS[order.orderStatus] || [];
      if (!allowed.includes(status)) {
        return sendError(res, 400, `Cannot change status from "${order.orderStatus}" to "${status}". Allowed: ${allowed.join(', ') || 'none'}`);
      }
      order.orderStatus = status;
      if (status === 'delivered') {
        order.deliveredAt = new Date();
        order.returnEligibleUntil = new Date(Date.now() + 7 * 24 * 60 * 60 * 1000); // 7 days
      }
      if (status === 'cancelled') {
        // Restore stock for cancelled orders
        for (const item of order.items) {
          await Product.findByIdAndUpdate(item.product, { $inc: { stock: item.quantity } });
        }
      }
    }
    if (paymentStatus) order.paymentStatus = paymentStatus;
    await order.save();
    return sendSuccess(res, 200, 'Order status updated', { order });
  } catch (error) { next(error); }
};

// @PUT /api/orders/:id/cancel — User self-cancel (only placed/confirmed)
const cancelOrder = async (req, res, next) => {
  try {
    const order = await Order.findOne({ _id: req.params.id, user: req.user._id });
    if (!order) return sendError(res, 404, 'Order not found');
    if (!['placed', 'confirmed'].includes(order.orderStatus)) {
      return sendError(res, 400, 'Order cannot be cancelled at this stage');
    }
    order.orderStatus = 'cancelled';
    // Restore stock
    for (const item of order.items) {
      await Product.findByIdAndUpdate(item.product, { $inc: { stock: item.quantity } });
    }
    await order.save();
    return sendSuccess(res, 200, 'Order cancelled successfully', { order });
  } catch (error) { next(error); }
};

// @PUT /api/orders/:id/payment-proof — User submits payment proof
const submitPaymentProof = async (req, res, next) => {
  try {
    const { upiTransactionId, paymentProofImage } = req.body;
    const order = await Order.findOne({ _id: req.params.id, user: req.user._id });
    if (!order) return sendError(res, 404, 'Order not found');
    if (order.paymentMethod === 'cod') return sendError(res, 400, 'Payment proof not required for COD orders');
    if (order.paymentStatus === 'paid') return sendError(res, 400, 'Payment already verified');
    if (upiTransactionId) order.upiTransactionId = upiTransactionId.trim();
    if (paymentProofImage) order.paymentProofImage = paymentProofImage.trim();
    await order.save();
    return sendSuccess(res, 200, 'Payment proof submitted. Admin will verify shortly.', { order });
  } catch (error) { next(error); }
};

// @PUT /api/orders/:id/verify-payment — Admin verifies payment
const verifyPayment = async (req, res, next) => {
  try {
    const order = await Order.findById(req.params.id);
    if (!order) return sendError(res, 404, 'Order not found');
    if (order.paymentStatus === 'paid') return sendError(res, 400, 'Payment already verified');
    order.paymentStatus = 'paid';
    order.paymentVerifiedAt = new Date();
    order.paymentVerifiedBy = req.user._id;
    await order.save();
    return sendSuccess(res, 200, 'Payment verified successfully', { order });
  } catch (error) { next(error); }
};

module.exports = { createOrder, getMyOrders, getOrder, getAllOrders, updateOrderStatus, cancelOrder, submitPaymentProof, verifyPayment };
