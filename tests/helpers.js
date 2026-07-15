// Shared factories/utilities for building realistic test state.
const request = require('supertest');
const app = require('../server');
const User = require('../models/User');
const Category = require('../models/Category');
const Product = require('../models/Product');
const { generateToken } = require('../utils/helpers');

const api = () => request(app);

// Create a user directly (bypassing OTP) and return { user, token }.
async function createUser(overrides = {}) {
  const suffix = Math.floor(Math.random() * 1e9);
  const data = {
    name: 'Test User',
    email: `user${suffix}@example.com`,
    mobile: `9${String(suffix).padStart(9, '0').slice(0, 9)}`,
    password: 'password123',
    role: 'user',
    ...overrides,
  };
  const user = await User.create(data);
  return { user, token: generateToken(user._id), password: data.password };
}

async function createAdmin(overrides = {}) {
  return createUser({ name: 'Admin User', role: 'admin', ...overrides });
}

async function createCategory(overrides = {}) {
  const suffix = Math.floor(Math.random() * 1e9);
  return Category.create({
    name: overrides.name || `Category ${suffix}`,
    slug: overrides.slug || `category-${suffix}`,
    ...overrides,
  });
}

// Create a realistic Ayurvedic product with all required medical-compliance fields.
async function createProduct(overrides = {}) {
  const suffix = Math.floor(Math.random() * 1e9);
  const category = overrides.category || (await createCategory())._id;
  return Product.create({
    name: overrides.name || `Ashwagandha ${suffix}`,
    slug: `ashwagandha-${suffix}`,
    description: 'Pure Ayurvedic Ashwagandha root powder for stress relief and vitality.',
    shortDescription: 'Stress relief & vitality',
    price: 500,
    discountPrice: 0,
    images: [{ url: 'https://example.com/img.png', alt: 'product' }],
    stock: 100,
    manufacturer: { name: 'Anushrut Labs', address: 'Maujpur', licenseNo: 'AY-123' },
    batchNumber: `B${suffix}`,
    expiryDate: new Date(Date.now() + 365 * 24 * 60 * 60 * 1000),
    manufacturingDate: new Date(Date.now() - 30 * 24 * 60 * 60 * 1000),
    dosageInstructions: '1 tsp twice daily with warm milk.',
    ingredients: [{ name: 'Ashwagandha', quantity: '100%' }],
    gstPercentage: 12,
    hsnCode: '3004',
    ...overrides,
    category,
  });
}

const auth = (token) => ({ Authorization: `Bearer ${token}` });

module.exports = { api, app, createUser, createAdmin, createCategory, createProduct, auth };
