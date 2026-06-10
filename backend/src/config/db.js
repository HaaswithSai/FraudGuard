const mongoose = require('mongoose');

const connectDB = async () => {
  try {
    const uri = process.env.MONGO_URI || 'mongodb://127.0.0.1:27017/fraudguard';
    const conn = await mongoose.connect(uri);
    console.log(`[Database] MongoDB Connected: ${conn.connection.host}`);

    // Auto-seed default test account if database is completely empty
    const User = require('../models/User');
    const existingUser = await User.findOne({ username: 'fraudguard_demo' });
    if (!existingUser) {
      console.log('[Database] Seeding default test credentials: Fraudguard_demo / password123');
      const testUser = new User({
        username: 'Fraudguard_demo',
        password: 'password123', // Automatically hashed
        email: process.env.EMAIL_USER || 'fraudguard_demo@email.com',
        phone: process.env.USER_PHONE_NUMBER || '+15555555555',
        role: 'admin'
      });
      await testUser.save();
      console.log('[Database] Default credentials for @Fraudguard_demo seeded successfully.');
    } else {
      // Keep seeded user contact info in sync with .env for easy testing
      let updated = false;
      if (process.env.EMAIL_USER && existingUser.email !== process.env.EMAIL_USER) {
        existingUser.email = process.env.EMAIL_USER;
        updated = true;
      }
      if (process.env.USER_PHONE_NUMBER && existingUser.phone !== process.env.USER_PHONE_NUMBER) {
        existingUser.phone = process.env.USER_PHONE_NUMBER;
        updated = true;
      }
      if (updated) {
        await existingUser.save();
        console.log('[Database] Updated @Fraudguard_demo profile to match .env contact details.');
      }
    }
  } catch (error) {
    console.error(`[Database Error] MongoDB connection failed: ${error.message}`);
    process.exit(1);
  }
};

module.exports = connectDB;
