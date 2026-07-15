const Cart = require('../models/Cart');
const Product = require('../models/Product');
const Coupon = require('../models/Coupon');
const { sendSuccess, sendError } = require('../utils/response');

const getCart = async (req, res, next) => {
  try {
    const cart = await Cart.findOne({ user: req.user._id }).populate('items.product', 'name images price discountPrice stock prescriptionRequired');
    if (!cart) return sendSuccess(res, 200, 'Cart is empty', { cart: { items: [], subtotal: 0, couponDiscount: 0 } });
    return sendSuccess(res, 200, 'Cart fetched', { cart });
  } catch (error) { next(error); }
};

const addToCart = async (req, res, next) => {
  try {
    const { productId, quantity = 1 } = req.body;
    const product = await Product.findById(productId);
    if (!product || !product.isActive) return sendError(res, 404, 'Product not found');
    if (product.stock < quantity) return sendError(res, 400, `Only ${product.stock} items available in stock`);
    const price = product.discountPrice > 0 ? product.discountPrice : product.price;
    let cart = await Cart.findOne({ user: req.user._id });
    if (!cart) cart = new Cart({ user: req.user._id, items: [] });
    const itemIndex = cart.items.findIndex((i) => i.product.toString() === productId);
    if (itemIndex > -1) {
      const newQty = cart.items[itemIndex].quantity + quantity;
      if (newQty > product.stock) return sendError(res, 400, `Cannot add more. Only ${product.stock} in stock.`);
      cart.items[itemIndex].quantity = newQty;
      cart.items[itemIndex].price = price; // keep price in sync with current product price
    } else {
      cart.items.push({ product: productId, quantity, price });
    }
    await cart.save();
    await cart.populate('items.product', 'name images price discountPrice stock');
    return sendSuccess(res, 200, 'Item added to cart', { cart });
  } catch (error) { next(error); }
};

const updateCartItem = async (req, res, next) => {
  try {
    const { productId, quantity } = req.body;
    if (quantity < 1) return sendError(res, 400, 'Quantity must be at least 1');
    const product = await Product.findById(productId);
    if (!product) return sendError(res, 404, 'Product not found');
    if (product.stock < quantity) return sendError(res, 400, `Only ${product.stock} items in stock`);
    const cart = await Cart.findOne({ user: req.user._id });
    if (!cart) return sendError(res, 404, 'Cart not found');
    const item = cart.items.find((i) => i.product.toString() === productId);
    if (!item) return sendError(res, 404, 'Item not in cart');
    item.quantity = quantity;
    item.price = product.discountPrice > 0 ? product.discountPrice : product.price; // sync price
    await cart.save();
    await cart.populate('items.product', 'name images price discountPrice stock');
    return sendSuccess(res, 200, 'Cart updated', { cart });
  } catch (error) { next(error); }
};

const removeFromCart = async (req, res, next) => {
  try {
    const { productId } = req.params;
    const cart = await Cart.findOne({ user: req.user._id });
    if (!cart) return sendError(res, 404, 'Cart not found');
    cart.items = cart.items.filter((i) => i.product.toString() !== productId);
    if (cart.items.length === 0) { cart.couponCode = null; cart.couponDiscount = 0; }
    await cart.save();
    await cart.populate('items.product', 'name images price discountPrice stock');
    return sendSuccess(res, 200, 'Item removed from cart', { cart });
  } catch (error) { next(error); }
};

const clearCart = async (req, res, next) => {
  try {
    await Cart.findOneAndUpdate({ user: req.user._id }, { items: [], couponCode: null, couponDiscount: 0 });
    return sendSuccess(res, 200, 'Cart cleared');
  } catch (error) { next(error); }
};

const applyCoupon = async (req, res, next) => {
  try {
    const { code } = req.body;
    const coupon = await Coupon.findOne({ code: code.toUpperCase(), isActive: true, expiryDate: { $gte: new Date() } });
    if (!coupon) return sendError(res, 400, 'Invalid or expired coupon code');
    if (coupon.usageLimit && coupon.usedCount >= coupon.usageLimit) return sendError(res, 400, 'Coupon usage limit reached');
    if (coupon.usedBy.includes(req.user._id)) return sendError(res, 400, 'You have already used this coupon');
    const cart = await Cart.findOne({ user: req.user._id }).populate('items.product');
    if (!cart || cart.items.length === 0) return sendError(res, 400, 'Your cart is empty');
    const subtotal = cart.items.reduce((acc, item) => acc + item.price * item.quantity, 0);
    if (subtotal < coupon.minOrderAmount) return sendError(res, 400, `Minimum order amount of ₹${coupon.minOrderAmount} required`);
    let discount = coupon.discountType === 'percentage'
      ? Math.round((subtotal * coupon.discountValue) / 100)
      : coupon.discountValue;
    if (coupon.maxDiscount) discount = Math.min(discount, coupon.maxDiscount);
    discount = Math.min(discount, subtotal); // never discount more than the cart value
    cart.couponCode = coupon.code;
    cart.couponDiscount = discount;
    await cart.save();
    return sendSuccess(res, 200, `Coupon applied! Saved ₹${discount}`, { cart, discount });
  } catch (error) { next(error); }
};

const removeCoupon = async (req, res, next) => {
  try {
    const cart = await Cart.findOneAndUpdate({ user: req.user._id }, { couponCode: null, couponDiscount: 0 }, { new: true });
    return sendSuccess(res, 200, 'Coupon removed', { cart });
  } catch (error) { next(error); }
};

module.exports = { getCart, addToCart, updateCartItem, removeFromCart, clearCart, applyCoupon, removeCoupon };
