const mongoose = require('mongoose');

const dropStaleMessageIndex = async () => {
  try {
    await mongoose.connection.collection('messages').dropIndex('message_id_1');
    console.log('Dropped stale index message_id_1');
  } catch (err) {
    if (err.codeName !== 'IndexNotFound' && err.codeName !== 'NamespaceNotFound') {
      throw err;
    }
  }
};

const connectDB = async () => {
  try {
    await mongoose.connect(process.env.MONGO_URI);
    console.log('MongoDB Connected');
    await dropStaleMessageIndex();
  } catch (err) {
    console.error('MongoDB connection failed:', err.message);
    process.exit(1);
  }
};

module.exports = connectDB;