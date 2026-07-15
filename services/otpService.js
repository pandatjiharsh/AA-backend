const OTP = require('../models/OTP');
const bcrypt = require('bcryptjs');
const { generateOTP, getOTPExpiry } = require('../utils/helpers');
const { sendOTPEmail } = require('./emailService');

const sendOTP = async (identifier, type) => {
  // Delete any existing OTP for this identifier + type
  await OTP.deleteMany({ identifier: identifier.toLowerCase(), type });

  const otp = generateOTP();
  const hashedOtp = await bcrypt.hash(otp, 10);

  await OTP.create({
    identifier: identifier.toLowerCase(),
    otp: hashedOtp,
    type,
    expiresAt: getOTPExpiry(),
  });

  // Send via email if it looks like an email
  if (identifier.includes('@')) {
    await sendOTPEmail(identifier, otp, type);
  } else {
    // SMS placeholder — integrate with SMS provider (e.g., Twilio, MSG91)
    console.log(`[SMS OTP] Would send OTP ${otp} to mobile: ${identifier}`);
    // TODO: await smsService.send(identifier, otp);
  }

  return otp; // Return for dev logging only; remove in production
};

const verifyOTP = async (identifier, otp, type) => {
  const record = await OTP.findOne({
    identifier: identifier.toLowerCase(),
    type,
    expiresAt: { $gt: new Date() },
  });

  if (!record) {
    return { valid: false, message: 'OTP expired or not found. Please request a new one.' };
  }

  if (record.attempts >= 5) {
    await OTP.deleteOne({ _id: record._id });
    return { valid: false, message: 'Maximum OTP attempts exceeded. Please request a new OTP.' };
  }

  const isMatch = await bcrypt.compare(otp, record.otp);
  if (!isMatch) {
    record.attempts += 1;
    await record.save();
    return { valid: false, message: `Invalid OTP. ${5 - record.attempts} attempts remaining.` };
  }

  // Valid — delete the used OTP
  await OTP.deleteOne({ _id: record._id });
  return { valid: true, message: 'OTP verified successfully.' };
};

module.exports = { sendOTP, verifyOTP };
