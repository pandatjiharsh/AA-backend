require('dotenv').config();
const mongoose = require('mongoose');
const User = require('./models/User');

const seedAdmin = async () => {
  try {
    // Determine the MongoDB URI
    const mongoURI = process.env.MONGO_URI || 'mongodb://127.0.0.1:27017/AA';
    
    console.log(`\n🌱 Connecting to MongoDB at ${mongoURI}...`);
    await mongoose.connect(mongoURI);
    console.log('✅ Connected to MongoDB.');

    const adminEmail = 'admin@gmail.com';
    const adminMobile = '9910916860';
    
    // Check if an admin with this email or mobile already exists
    const existingAdmin = await User.findOne({
      $or: [{ email: adminEmail }, { mobile: adminMobile }]
    });

    if (existingAdmin) {
      console.log(`\n⚠️ Admin user already exists with email ${existingAdmin.email} or mobile ${existingAdmin.mobile}.`);
      
      // Ensure the existing user has the admin role
      if (existingAdmin.role !== 'admin') {
        existingAdmin.role = 'admin';
        await existingAdmin.save();
        console.log(`✅ Updated existing user ${existingAdmin.email} to have 'admin' role.`);
      } else {
        console.log(`✅ User ${existingAdmin.email} is already an admin. No action needed.`);
      }
    } else {
      console.log('\n⏳ Creating new master admin user...');
      
      const adminUser = new User({
        name: 'admin',
        email: adminEmail,
        mobile: adminMobile,
        password: 'admin@123',
        role: 'admin',
        isMobileVerified: true,
        isEmailVerified: true
      });

      await adminUser.save();
      console.log('🎉 Master admin user created successfully!');
      console.log(`
      ---------------------------------
      📝 Admin Credentials
      ---------------------------------
      Email:    ${adminEmail}
      Mobile:   ${adminMobile}
      Password: admin@123
      Role:     admin
      ---------------------------------
      `);
    }

  } catch (error) {
    console.error('\n❌ Error during database seeding:');
    console.error(error);
  } finally {
    // Close the database connection
    if (mongoose.connection.readyState !== 0) {
      console.log('\n🔌 Closing database connection...');
      await mongoose.disconnect();
      console.log('✅ Connection closed.');
    }
    process.exit(0);
  }
};

// Run the seed function
seedAdmin();
