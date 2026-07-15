const express = require('express');
const { body } = require('express-validator');
const router = express.Router();
const { register, login, sendOTPController, verifyOTPController, resetPassword, getMe, updateProfile, changePassword } = require('../controllers/authController');
const { protect } = require('../middleware/auth');
const { authLimiter, otpLimiter } = require('../middleware/rateLimiter');
const validate = require('../middleware/validate');

router.post('/register', authLimiter, [
  body('name').trim().notEmpty().withMessage('Name is required').isLength({ max: 100 }),
  body('email').isEmail().withMessage('Valid email is required').normalizeEmail(),
  body('mobile').matches(/^[6-9]\d{9}$/).withMessage('Valid 10-digit mobile required'),
  body('password').isLength({ min: 6 }).withMessage('Password must be at least 6 characters'),
], validate, register);

router.post('/login', authLimiter, [
  body('identifier').notEmpty().withMessage('Email or mobile is required'),
  body('password').notEmpty().withMessage('Password is required'),
], validate, login);

router.post('/send-otp', otpLimiter, [
  body('identifier').notEmpty().withMessage('Email or mobile is required'),
  body('type').isIn(['login', 'register', 'reset', 'verify']).withMessage('Invalid OTP type'),
], validate, sendOTPController);

router.post('/verify-otp', [
  body('identifier').notEmpty(),
  body('otp').isLength({ min: 6, max: 6 }).withMessage('OTP must be 6 digits'),
  body('type').isIn(['login', 'register', 'reset', 'verify']),
], validate, verifyOTPController);

router.post('/reset-password', [
  body('identifier').notEmpty(),
  body('otp').isLength({ min: 6, max: 6 }),
  body('newPassword').isLength({ min: 6 }).withMessage('Password must be at least 6 characters'),
], validate, resetPassword);

router.get('/me', protect, getMe);
router.put('/update-profile', protect, [
  body('name').optional().trim().notEmpty(),
  body('email').optional().isEmail().normalizeEmail(),
  body('mobile').optional().matches(/^[6-9]\d{9}$/),
], validate, updateProfile);

router.put('/change-password', protect, [
  body('currentPassword').notEmpty(),
  body('newPassword').isLength({ min: 6 }),
], validate, changePassword);

module.exports = router;
