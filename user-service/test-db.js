const mongoose = require('mongoose');
const MONGO_URI = 'mongodb+srv://thiva:thiva2000%40@cluster0.kob2otx.mongodb.net/?retryWrites=true&w=majority&appName=Cluster0';

console.log('Testing connection to:', MONGO_URI);

const User = require('./models/User');

mongoose.connect(MONGO_URI)
  .then(async () => {
    console.log('Successfully connected to MongoDB Atlas!');
    try {
      const count = await User.countDocuments();
      console.log('User count in database:', count);
      const users = await User.find({}, '-password').limit(1);
      console.log('Sample user retrieved:', users.length > 0 ? 'Yes' : 'No');
      process.exit(0);
    } catch (queryErr) {
      console.error('Query failed:', queryErr.message);
      process.exit(1);
    }
  })
  .catch(err => {
    console.error('Connection failed details:');
    console.error(err);
    process.exit(1);
  });
