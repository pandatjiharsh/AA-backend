const User = require('../models/User');
const Product = require('../models/Product');
const { sendSuccess, sendError } = require('../utils/response');

const getWishlist = async (req, res, next) => {
  try {
    const user = await User.findById(req.user._id).populate('wishlist', 'name images price discountPrice stock ratings');
    return sendSuccess(res, 200, 'Wishlist fetched', { wishlist: user.wishlist });
  } catch (error) { next(error); }
};

const addToWishlist = async (req, res, next) => {
  try {
    const { productId } = req.body;
    const product = await Product.findById(productId);
    if (!product) return sendError(res, 404, 'Product not found');
    const user = await User.findById(req.user._id);
    if (user.wishlist.includes(productId)) return sendError(res, 400, 'Product already in wishlist');
    user.wishlist.push(productId);
    await user.save();
    return sendSuccess(res, 200, 'Added to wishlist');
  } catch (error) { next(error); }
};

const removeFromWishlist = async (req, res, next) => {
  try {
    const { productId } = req.params;
    await User.findByIdAndUpdate(req.user._id, { $pull: { wishlist: productId } });
    return sendSuccess(res, 200, 'Removed from wishlist');
  } catch (error) { next(error); }
};

module.exports = { getWishlist, addToWishlist, removeFromWishlist };
