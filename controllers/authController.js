const { body } = require('express-validator');
const User = require('../models/User');
const { sendOTP, verifyOTP } = require('../services/otpService');
const { generateToken } = require('../utils/helpers');
const { sendSuccess, sendError } = require('../utils/response');

// @POST /api/auth/register
const register = async (req, res, next) => {
  try {
    const { name, email, mobile, password } = req.body;
    const existingUser = await User.findOne({ $or: [{ email }, { mobile }] });
    if (existingUser) {
      return sendError(res, 400, existingUser.email === email ? 'Email already registered' : 'Mobile number already registered');
    }
    const user = await User.create({ name, email, mobile, password });
    const token = generateToken(user._id);
    return sendSuccess(res, 201, 'Registration successful', {
      token,
      user: { _id: user._id, name: user.name, email: user.email, mobile: user.mobile, role: user.role },
    });
  } catch (error) {
    next(error);
  }
};

// @POST /api/auth/login
const login = async (req, res, next) => {
  try {
    const { identifier, password } = req.body; // identifier = email or mobile
    const isEmail = identifier.includes('@');
    const query = isEmail ? { email: identifier.toLowerCase() } : { mobile: identifier };
    const user = await User.findOne(query).select('+password');
    if (!user) {
      return sendError(res, 401, 'Invalid credentials');
    }
    if (!user.isActive) {
      return sendError(res, 403, 'Your account has been deactivated');
    }
    const isMatch = await user.comparePassword(password);
    if (!isMatch) {
      return sendError(res, 401, 'Invalid credentials');
    }
    const token = generateToken(user._id);
    return sendSuccess(res, 200, 'Login successful', {
      token,
      user: { _id: user._id, name: user.name, email: user.email, mobile: user.mobile, role: user.role },
    });
  } catch (error) {
    next(error);
  }
};

// @POST /api/auth/send-otp
const sendOTPController = async (req, res, next) => {
  try {
    const { identifier, type } = req.body;
    // For register type, check if user already exists
    if (type === 'register') {
      const isEmail = identifier.includes('@');
      const query = isEmail ? { email: identifier.toLowerCase() } : { mobile: identifier };
      const existing = await User.findOne(query);
      if (existing) return sendError(res, 400, isEmail ? 'Email already registered' : 'Mobile already registered');
    }
    // For other types (login/reset), check user exists
    if (type === 'login' || type === 'reset') {
      const isEmail = identifier.includes('@');
      const query = isEmail ? { email: identifier.toLowerCase() } : { mobile: identifier };
      const user = await User.findOne(query);
      if (!user) return sendError(res, 404, 'No account found with this identifier');
    }
    await sendOTP(identifier, type);
    return sendSuccess(res, 200, `OTP sent successfully to ${identifier}`);
  } catch (error) {
    next(error);
  }
};

// @POST /api/auth/verify-otp
const verifyOTPController = async (req, res, next) => {
  try {
    const { identifier, otp, type } = req.body;
    const result = await verifyOTP(identifier, otp, type);
    if (!result.valid) {
      return sendError(res, 400, result.message);
    }
    // If login OTP, fetch user and return token
    if (type === 'login') {
      const isEmail = identifier.includes('@');
      const query = isEmail ? { email: identifier.toLowerCase() } : { mobile: identifier };
      const user = await User.findOne(query);
      if (!user) return sendError(res, 404, 'User not found');
      const token = generateToken(user._id);
      return sendSuccess(res, 200, 'OTP verified, login successful', {
        token,
        user: { _id: user._id, name: user.name, email: user.email, mobile: user.mobile, role: user.role },
      });
    }
    return sendSuccess(res, 200, result.message, { otpVerified: true });
  } catch (error) {
    next(error);
  }
};

// @POST /api/auth/reset-password
const resetPassword = async (req, res, next) => {
  try {
    const { identifier, otp, newPassword } = req.body;
    const result = await verifyOTP(identifier, otp, 'reset');
    if (!result.valid) return sendError(res, 400, result.message);
    const isEmail = identifier.includes('@');
    const query = isEmail ? { email: identifier.toLowerCase() } : { mobile: identifier };
    const user = await User.findOne(query);
    if (!user) return sendError(res, 404, 'User not found');
    user.password = newPassword;
    await user.save();
    return sendSuccess(res, 200, 'Password reset successfully');
  } catch (error) {
    next(error);
  }
};

// @GET /api/auth/me
const getMe = async (req, res, next) => {
  try {
    const user = await User.findById(req.user._id);
    return sendSuccess(res, 200, 'User profile fetched', { user });
  } catch (error) {
    next(error);
  }
};

// @PUT /api/auth/update-profile
const updateProfile = async (req, res, next) => {
  try {
    const { name, email, mobile } = req.body;
    const user = await User.findByIdAndUpdate(
      req.user._id,
      { name, email, mobile },
      { new: true, runValidators: true }
    );
    return sendSuccess(res, 200, 'Profile updated successfully', { user });
  } catch (error) {
    next(error);
  }
};

// @PUT /api/auth/change-password
const changePassword = async (req, res, next) => {
  try {
    const { currentPassword, newPassword } = req.body;
    const user = await User.findById(req.user._id).select('+password');
    const isMatch = await user.comparePassword(currentPassword);
    if (!isMatch) return sendError(res, 400, 'Current password is incorrect');
    user.password = newPassword;
    await user.save();
    return sendSuccess(res, 200, 'Password changed successfully');
  } catch (error) {
    next(error);
  }
};

module.exports = { register, login, sendOTPController, verifyOTPController, resetPassword, getMe, updateProfile, changePassword };
