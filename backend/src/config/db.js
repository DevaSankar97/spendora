const mongoose = require('mongoose');

/**
 * Connect to MongoDB using MONGO_URI from the environment.
 * This is only ever called from server.js (never from app.js or tests),
 * so that requiring app.js remains free of side effects.
 */
const connectDB = async () => {
  try {
    const conn = await mongoose.connect(process.env.MONGO_URI, {
      // Modern mongoose (>=6) no longer needs useNewUrlParser/useUnifiedTopology,
      // but they are harmless if passed on older drivers.
      // Fail fast (default is 30s) so a bad MONGO_URI / unreachable DB at
      // startup surfaces quickly in logs/health checks instead of hanging.
      serverSelectionTimeoutMS: 5000,
    });
    console.log(`MongoDB connected: ${conn.connection.host}`);
    return conn;
  } catch (err) {
    console.error(`MongoDB connection error: ${err.message}`);
    process.exit(1);
  }
};

module.exports = connectDB;
