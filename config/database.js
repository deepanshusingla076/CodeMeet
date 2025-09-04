const mongoose = require('mongoose');
const dotenv = require('dotenv');

dotenv.config();

const connectDB = async () => {
  try {
    const conn = await mongoose.connect(process.env.MONGODB_URI || 'mongodb://localhost:27017/codemeet', {
      useNewUrlParser: true,
      useUnifiedTopology: true,
    });

    console.log(`[DATABASE] MongoDB Connected: ${conn.connection.host}`);
    
    // Handle connection events
    mongoose.connection.on('error', (err) => {
      console.error('[DATABASE] MongoDB connection error:', err);
    });

    mongoose.connection.on('disconnected', () => {
      console.log('[DATABASE] MongoDB disconnected');
    });

    // Graceful shutdown
    process.on('SIGINT', async () => {
      await mongoose.connection.close();
      console.log('[DATABASE] MongoDB connection closed through app termination');
      process.exit(0);
    });

  } catch (error) {
    console.error('[DATABASE] Error connecting to MongoDB:', error.message);
    process.exit(1);
  }
};

module.exports = connectDB;
