/**
 * Full catalogue + users seeder for Anushrut Ayurveda.
 * Idempotent: safe to run multiple times — it upserts by unique key and skips existing records.
 *
 *   npm run seed:data
 *
 * Creates: categories, a realistic Ayurvedic product catalogue, an admin,
 * several customers, sample coupons, and the UPI payment settings.
 */
require('dotenv').config();
const mongoose = require('mongoose');
const User = require('./models/User');
const Category = require('./models/Category');
const Product = require('./models/Product');
const Coupon = require('./models/Coupon');
const Setting = require('./models/Setting');
const { slugify } = require('./utils/helpers');

const day = 24 * 60 * 60 * 1000;
const fromNow = (days) => new Date(Date.now() + days * day);
const agoDays = (days) => new Date(Date.now() - days * day);

const CATEGORIES = [
  { name: 'Immunity', description: 'Boost natural defence and vitality' },
  { name: 'Digestion', description: 'Gut health and digestive wellness' },
  { name: 'Stress Relief', description: 'Calm the mind, improve sleep' },
  { name: 'Skin & Hair', description: 'Ayurvedic skin and hair care' },
  { name: 'Joint Care', description: 'Bone, joint and muscle support' },
  { name: 'Respiratory', description: 'Lung and respiratory wellness' },
];

// name resolved against the categories above by `cat`
const PRODUCTS = [
  { name: 'Ashwagandha Root Powder', cat: 'Stress Relief', price: 499, discountPrice: 399, stock: 120, featured: true, hsnCode: '1211', ingredients: [{ name: 'Ashwagandha (Withania somnifera)', quantity: '100%' }], dosage: '1 tsp twice daily with warm milk.' },
  { name: 'Chyawanprash Immunity Booster', cat: 'Immunity', price: 349, discountPrice: 299, stock: 200, featured: true, hsnCode: '2106', ingredients: [{ name: 'Amla', quantity: '40%' }, { name: 'Herbal blend', quantity: '60%' }], dosage: '1-2 tsp daily, morning and evening.' },
  { name: 'Triphala Churna', cat: 'Digestion', price: 249, stock: 90, hsnCode: '3004', ingredients: [{ name: 'Amalaki' }, { name: 'Bibhitaki' }, { name: 'Haritaki' }], dosage: '1 tsp at bedtime with warm water.' },
  { name: 'Brahmi Brain Tonic Syrup', cat: 'Stress Relief', price: 299, stock: 8, hsnCode: '3004', ingredients: [{ name: 'Brahmi (Bacopa monnieri)', quantity: '500mg/5ml' }], dosage: '10ml twice daily.', prescriptionRequired: false },
  { name: 'Neem & Tulsi Face Wash', cat: 'Skin & Hair', price: 199, discountPrice: 149, stock: 150, featured: true, hsnCode: '3401', ingredients: [{ name: 'Neem extract' }, { name: 'Tulsi extract' }], dosage: 'Apply on wet face, rinse. Twice daily.' },
  { name: 'Bhringraj Hair Oil', cat: 'Skin & Hair', price: 399, discountPrice: 329, stock: 75, hsnCode: '3305', ingredients: [{ name: 'Bhringraj' }, { name: 'Coconut oil base' }], dosage: 'Massage into scalp 2-3 times a week.' },
  { name: 'Shatavari Wellness Capsules', cat: 'Immunity', price: 549, stock: 60, hsnCode: '3004', ingredients: [{ name: 'Shatavari (Asparagus racemosus)', quantity: '500mg' }], dosage: '1 capsule twice daily after meals.' },
  { name: 'Ginger-Honey Cough Syrup', cat: 'Respiratory', price: 179, stock: 5, hsnCode: '3004', ingredients: [{ name: 'Ginger' }, { name: 'Honey' }, { name: 'Tulsi' }], dosage: '5-10ml thrice daily.', prescriptionRequired: false },
  { name: 'Guggul Joint Support Tablets', cat: 'Joint Care', price: 459, discountPrice: 399, stock: 40, hsnCode: '3004', ingredients: [{ name: 'Shuddha Guggulu', quantity: '500mg' }], dosage: '1 tablet twice daily with warm water.' },
  { name: 'Turmeric Curcumin Capsules', cat: 'Immunity', price: 399, stock: 110, featured: true, hsnCode: '3004', ingredients: [{ name: 'Curcumin', quantity: '95%' }, { name: 'Black pepper extract' }], dosage: '1 capsule daily after food.' },
  { name: 'Sitopaladi Churna', cat: 'Respiratory', price: 220, stock: 3, hsnCode: '3004', ingredients: [{ name: 'Mishri' }, { name: 'Vanslochan' }, { name: 'Pippali' }], dosage: '1/2 tsp with honey twice daily.' },
  { name: 'Amla Digestive Juice', cat: 'Digestion', price: 269, discountPrice: 229, stock: 85, hsnCode: '2009', ingredients: [{ name: 'Amla (Indian Gooseberry)', quantity: '100%' }], dosage: '20-30ml with water on empty stomach.' },
];

const CUSTOMERS = [
  { name: 'Ramesh Kumar', email: 'ramesh@example.com', mobile: '9810000001' },
  { name: 'Sita Sharma', email: 'sita@example.com', mobile: '9810000002' },
  { name: 'Amit Verma', email: 'amit@example.com', mobile: '9810000003' },
  { name: 'Priya Nair', email: 'priya@example.com', mobile: '9810000004' },
  { name: 'Vikram Singh', email: 'vikram@example.com', mobile: '9810000005' },
];

const COUPONS = [
  { code: 'WELCOME10', description: '10% off your first order (max ₹150)', discountType: 'percentage', discountValue: 10, maxDiscount: 150, minOrderAmount: 299, expiryDate: fromNow(90) },
  { code: 'FLAT50', description: '₹50 off on orders above ₹499', discountType: 'fixed', discountValue: 50, minOrderAmount: 499, expiryDate: fromNow(90) },
];

async function upsertCategory(c) {
  const existing = await Category.findOne({ name: c.name });
  if (existing) return existing;
  return Category.create({ ...c, slug: slugify(c.name) });
}

async function upsertUser(data) {
  const existing = await User.findOne({ $or: [{ email: data.email }, { mobile: data.mobile }] });
  if (existing) return existing;
  return User.create(data);
}

async function upsertProduct(p, categoryId) {
  const existing = await Product.findOne({ name: p.name });
  if (existing) return existing;
  return Product.create({
    name: p.name,
    slug: `${slugify(p.name)}-${Math.floor(Math.random() * 100000)}`,
    description: `${p.name} — a premium Ayurvedic preparation from Anushrut Ayurveda, crafted to traditional standards for everyday wellness.`,
    shortDescription: `${p.name} for daily wellness`,
    price: p.price,
    discountPrice: p.discountPrice || 0,
    images: [{ url: '/uploads/placeholder-product.png', alt: p.name }],
    category: categoryId,
    stock: p.stock,
    lowStockThreshold: 10,
    prescriptionRequired: !!p.prescriptionRequired,
    manufacturer: { name: 'Anushrut Ayurveda Pvt. Ltd.', address: 'Maujpur, Delhi, India', licenseNo: 'AYUSH/DL/2021/0456' },
    batchNumber: `AA-${Math.floor(1000 + Math.random() * 9000)}`,
    expiryDate: fromNow(540),
    manufacturingDate: agoDays(60),
    dosageInstructions: p.dosage,
    ingredients: p.ingredients || [],
    gstPercentage: 12,
    hsnCode: p.hsnCode || '3004',
    featured: !!p.featured,
    unit: 'pack',
    weight: '100',
  });
}

async function run() {
  const uri = process.env.MONGO_URI || 'mongodb://127.0.0.1:27017/AA';
  console.log(`\n🌱 Connecting to ${uri} ...`);
  await mongoose.connect(uri);
  console.log('✅ Connected.\n');

  // Categories
  const catMap = {};
  for (const c of CATEGORIES) {
    const cat = await upsertCategory(c);
    catMap[c.name] = cat._id;
  }
  console.log(`📂 Categories ready: ${Object.keys(catMap).length}`);

  // Products
  let created = 0;
  const countByCat = {};
  for (const p of PRODUCTS) {
    const before = await Product.countDocuments({ name: p.name });
    await upsertProduct(p, catMap[p.cat]);
    if (before === 0) { created++; countByCat[p.cat] = (countByCat[p.cat] || 0) + 1; }
  }
  // Keep category.productCount in sync with active products
  for (const [name, id] of Object.entries(catMap)) {
    const count = await Product.countDocuments({ category: id, isActive: true });
    await Category.findByIdAndUpdate(id, { productCount: count });
  }
  console.log(`💊 Products ready: ${await Product.countDocuments()} total (${created} new this run)`);

  // Admin
  const admin = await upsertUser({ name: 'Store Admin', email: 'admin@anushrut.com', mobile: '9910916860', password: 'Admin@123', role: 'admin', isVerified: true });
  if (admin.role !== 'admin') { admin.role = 'admin'; await admin.save(); }
  console.log(`👑 Admin ready: ${admin.email} (password: Admin@123)`);

  // Customers
  let newCustomers = 0;
  for (const c of CUSTOMERS) {
    const before = await User.countDocuments({ email: c.email });
    await upsertUser({ ...c, password: 'password123', isVerified: true });
    if (before === 0) newCustomers++;
  }
  console.log(`🧑‍🤝‍🧑 Customers ready: ${CUSTOMERS.length} (${newCustomers} new). Password for all: password123`);

  // Coupons
  for (const c of COUPONS) {
    const existing = await Coupon.findOne({ code: c.code });
    if (!existing) await Coupon.create(c);
  }
  console.log(`🎟️  Coupons ready: ${COUPONS.map(c => c.code).join(', ')}`);

  // Payment settings (so UPI works immediately; change these in Admin → Settings)
  const settings = [
    { key: 'merchant_upi_id', value: '9910916860@ptsbi', description: 'Merchant UPI ID for payment links' },
    { key: 'merchant_name', value: 'Anushrut Ayurveda', description: 'Merchant display name' },
  ];
  for (const s of settings) {
    await Setting.findOneAndUpdate({ key: s.key }, s, { upsert: true, new: true, setDefaultsOnInsert: true });
  }
  console.log('💳 Payment settings ready: merchant_upi_id, merchant_name');

  console.log('\n✅ Seed complete.\n');
  await mongoose.disconnect();
  process.exit(0);
}

run().catch(async (err) => {
  console.error('\n❌ Seed failed:', err);
  try { await mongoose.disconnect(); } catch {}
  process.exit(1);
});
