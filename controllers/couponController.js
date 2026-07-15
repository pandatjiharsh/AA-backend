const Coupon = require('../models/Coupon');
const { sendSuccess, sendError } = require('../utils/response');

const getCoupons = async (req, res, next) => {
  try {
    const coupons = await Coupon.find().sort({ createdAt: -1 });
    return sendSuccess(res, 200, 'Coupons fetched', { coupons });
  } catch (error) { next(error); }
};

const createCoupon = async (req, res, next) => {
  try {
    const coupon = await Coupon.create(req.body);
    return sendSuccess(res, 201, 'Coupon created', { coupon });
  } catch (error) { next(error); }
};

const updateCoupon = async (req, res, next) => {
  try {
    const coupon = await Coupon.findByIdAndUpdate(req.params.id, req.body, { new: true, runValidators: true });
    if (!coupon) return sendError(res, 404, 'Coupon not found');
    return sendSuccess(res, 200, 'Coupon updated', { coupon });
  } catch (error) { next(error); }
};

const deleteCoupon = async (req, res, next) => {
  try {
    const coupon = await Coupon.findByIdAndDelete(req.params.id);
    if (!coupon) return sendError(res, 404, 'Coupon not found');
    return sendSuccess(res, 200, 'Coupon deleted');
  } catch (error) { next(error); }
};

const validateCoupon = async (req, res, next) => {
  try {
    const { code, subtotal } = req.body;
    const coupon = await Coupon.findOne({ code: code.toUpperCase(), isActive: true, expiryDate: { $gte: new Date() } });
    if (!coupon) return sendError(res, 400, 'Invalid or expired coupon');
    if (coupon.usageLimit && coupon.usedCount >= coupon.usageLimit) return sendError(res, 400, 'Coupon usage limit reached');
    if (coupon.usedBy.includes(req.user._id)) return sendError(res, 400, 'You have already used this coupon');
    if (subtotal < coupon.minOrderAmount) return sendError(res, 400, `Minimum order ₹${coupon.minOrderAmount} required`);
    let discount = coupon.discountType === 'percentage' ? Math.round((subtotal * coupon.discountValue) / 100) : coupon.discountValue;
    if (coupon.maxDiscount) discount = Math.min(discount, coupon.maxDiscount);
    return sendSuccess(res, 200, 'Coupon valid', { coupon: { code: coupon.code, discountType: coupon.discountType, discountValue: coupon.discountValue }, discount });
  } catch (error) { next(error); }
};

module.exports = { getCoupons, createCoupon, updateCoupon, deleteCoupon, validateCoupon };
