require('dotenv').config();
const mongoose = require('mongoose');
const User = require('../models/User');
const connectDB = require('../config/db');

async function makeAdmin() {
  await connectDB();
  try {
    const user = await User.findOne({ email: 'admin@email.com' });
    if (user) {
      user.role = 'admin';
      await user.save();
      console.log('✅ User successfully made an admin!');
    } else {
      console.log('❌ User admin@email.com not found. Please register first.');
    }
  } catch (error) {
    console.error('❌ Error updating user:', error.message);
  } finally {
    mongoose.connection.close();
    process.exit(0);
  }
}

makeAdmin();
