const Category = require('../models/Category');
const { sendSuccess, sendError } = require('../utils/response');
const { slugify } = require('../utils/helpers');

const getCategories = async (req, res, next) => {
  try {
    const categories = await Category.find({ isActive: true }).sort({ name: 1 });
    return sendSuccess(res, 200, 'Categories fetched', { categories });
  } catch (error) { next(error); }
};

const getCategory = async (req, res, next) => {
  try {
    const category = await Category.findById(req.params.id);
    if (!category) return sendError(res, 404, 'Category not found');
    return sendSuccess(res, 200, 'Category fetched', { category });
  } catch (error) { next(error); }
};

const createCategory = async (req, res, next) => {
  try {
    const { name, description, image } = req.body;
    const slug = slugify(name);
    const category = await Category.create({ name, slug, description, image });
    return sendSuccess(res, 201, 'Category created', { category });
  } catch (error) { next(error); }
};

const updateCategory = async (req, res, next) => {
  try {
    const { name, ...rest } = req.body;
    const updateData = { ...rest };
    if (name) { updateData.name = name; updateData.slug = slugify(name); }
    const category = await Category.findByIdAndUpdate(req.params.id, updateData, { new: true, runValidators: true });
    if (!category) return sendError(res, 404, 'Category not found');
    return sendSuccess(res, 200, 'Category updated', { category });
  } catch (error) { next(error); }
};

const deleteCategory = async (req, res, next) => {
  try {
    const category = await Category.findByIdAndUpdate(req.params.id, { isActive: false }, { new: true });
    if (!category) return sendError(res, 404, 'Category not found');
    return sendSuccess(res, 200, 'Category deleted');
  } catch (error) { next(error); }
};

module.exports = { getCategories, getCategory, createCategory, updateCategory, deleteCategory };
