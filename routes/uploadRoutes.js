const express = require('express');
const path = require('path');
const fs = require('fs');
const multer = require('multer');
const router = express.Router();
const { protect, isAdmin } = require('../middleware/auth');
const { sendSuccess, sendError } = require('../utils/response');

const uploadDir = path.join(__dirname, '..', 'uploads');
if (!fs.existsSync(uploadDir)) fs.mkdirSync(uploadDir, { recursive: true });

const storage = multer.diskStorage({
  destination: (req, file, cb) => cb(null, uploadDir),
  filename: (req, file, cb) => {
    const ext = path.extname(file.originalname).toLowerCase();
    const base = path.basename(file.originalname, ext).replace(/[^a-z0-9]/gi, '-').slice(0, 40) || 'image';
    cb(null, `${Date.now()}-${Math.round(Math.random() * 1e9)}-${base}${ext}`);
  },
});

const fileFilter = (req, file, cb) => {
  if (/^image\/(jpe?g|png|webp|gif|avif)$/.test(file.mimetype)) return cb(null, true);
  cb(new Error('Only image files (jpg, png, webp, gif, avif) are allowed'));
};

const upload = multer({ storage, fileFilter, limits: { fileSize: 5 * 1024 * 1024, files: 6 } });

// Wrap multer so its errors return clean 400s instead of a generic 500
const acceptImages = (req, res, next) => {
  upload.array('images', 6)(req, res, (err) => {
    if (err) return sendError(res, 400, err.message || 'Image upload failed');
    next();
  });
};

// @POST /api/uploads/images — Admin: upload up to 6 product images
router.post('/images', protect, isAdmin, acceptImages, (req, res) => {
  if (!req.files || req.files.length === 0) return sendError(res, 400, 'No images uploaded');
  const images = req.files.map((f) => ({ url: `/uploads/${f.filename}`, alt: '' }));
  return sendSuccess(res, 201, 'Images uploaded', { images });
});

module.exports = router;
