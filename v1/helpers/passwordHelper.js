const bcrypt = require('bcryptjs');

// Function to hash a password
async function hashPassword(password) {
  return await bcrypt.hash(password, 10);
}

// Function to compare a password with a hash
async function comparePassword(password, hash) {
  return await bcrypt.compare(password, hash);
}

module.exports = { hashPassword, comparePassword };
