const Product = require('../models/Product');
const Category = require('../models/Category');
const { sendSuccess, sendError, sendPaginated } = require('../utils/response');
const { slugify } = require('../utils/helpers');

// @GET /api/products — list with pagination, filter, search, sort
const getProducts = async (req, res, next) => {
  try {
    const { page = 1, limit = 12, category, search, minPrice, maxPrice, sort = 'createdAt', order = 'desc', featured } = req.query;
    const query = { isActive: true };
    if (category) query.category = category;
    if (featured === 'true') query.featured = true;
    if (search) query.$text = { $search: search };
    if (minPrice || maxPrice) {
      query.$or = [
        { discountPrice: { ...(minPrice ? { $gte: Number(minPrice) } : {}), ...(maxPrice ? { $lte: Number(maxPrice) } : {}) } },
        { price: { ...(minPrice ? { $gte: Number(minPrice) } : {}), ...(maxPrice ? { $lte: Number(maxPrice) } : {}) } },
      ];
    }
    const sortObj = {};
    sortObj[sort] = order === 'asc' ? 1 : -1;
    const skip = (Number(page) - 1) * Number(limit);
    const [products, total] = await Promise.all([
      Product.find(query).populate('category', 'name slug').sort(sortObj).skip(skip).limit(Number(limit)),
      Product.countDocuments(query),
    ]);
    return sendPaginated(res, products, total, page, limit, 'Products fetched successfully');
  } catch (error) {
    next(error);
  }
};

// @GET /api/products/:id
const getProduct = async (req, res, next) => {
  try {
    const product = await Product.findOne({ _id: req.params.id, isActive: true }).populate('category', 'name slug');
    if (!product) return sendError(res, 404, 'Product not found');
    return sendSuccess(res, 200, 'Product fetched', { product });
  } catch (error) {
    next(error);
  }
};

// @GET /api/products/slug/:slug
const getProductBySlug = async (req, res, next) => {
  try {
    const product = await Product.findOne({ slug: req.params.slug, isActive: true }).populate('category', 'name slug');
    if (!product) return sendError(res, 404, 'Product not found');
    return sendSuccess(res, 200, 'Product fetched', { product });
  } catch (error) {
    next(error);
  }
};

// @POST /api/products — Admin
const createProduct = async (req, res, next) => {
  try {
    const data = req.body;
    data.slug = slugify(data.name) + '-' + Date.now();
    const product = await Product.create(data);
    // Update category product count
    await Category.findByIdAndUpdate(data.category, { $inc: { productCount: 1 } });
    return sendSuccess(res, 201, 'Product created successfully', { product });
  } catch (error) {
    next(error);
  }
};

// @PUT /api/products/:id — Admin
const updateProduct = async (req, res, next) => {
  try {
    const { name, ...rest } = req.body;
    const updateData = { ...rest };
    if (name) {
      updateData.name = name;
      updateData.slug = slugify(name) + '-' + Date.now();
    }
    const product = await Product.findByIdAndUpdate(req.params.id, updateData, { new: true, runValidators: true });
    if (!product) return sendError(res, 404, 'Product not found');
    return sendSuccess(res, 200, 'Product updated successfully', { product });
  } catch (error) {
    next(error);
  }
};

// @DELETE /api/products/:id — Admin
const deleteProduct = async (req, res, next) => {
  try {
    const product = await Product.findById(req.params.id);
    if (!product) return sendError(res, 404, 'Product not found');
    const wasActive = product.isActive;
    product.isActive = false;
    await product.save();
    // Only decrement the category count if the product was actually active (avoid drift on re-delete)
    if (wasActive) await Category.findByIdAndUpdate(product.category, { $inc: { productCount: -1 } });
    return sendSuccess(res, 200, 'Product deleted successfully');
  } catch (error) {
    next(error);
  }
};

// @GET /api/products/featured
const getFeaturedProducts = async (req, res, next) => {
  try {
    const products = await Product.find({ featured: true, isActive: true }).populate('category', 'name slug').limit(8);
    return sendSuccess(res, 200, 'Featured products fetched', { products });
  } catch (error) {
    next(error);
  }
};

module.exports = { getProducts, getProduct, getProductBySlug, createProduct, updateProduct, deleteProduct, getFeaturedProducts };
