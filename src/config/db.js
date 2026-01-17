const mongoose = require("mongoose");

const connectDB = async () => {
  if (!process.env.DB_URL) {

    console.log(process.env.DB_URL);
    
    console.log("No DB_URL provided, running with in-memory storage");
    return;
  }

  try {
    await mongoose.connect(process.env.DB_URL);
    console.log("MongoDB connected");
  } catch (error) {
    console.log(process.env.DB_URL);
    console.warn("MongoDB connection failed, running without database:", error.message);
    console.log("Application will use in-memory storage for testing");
  }
};

module.exports = connectDB;
