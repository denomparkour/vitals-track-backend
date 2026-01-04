const jwt = require('jsonwebtoken');

const JWT_SECRET = process.env.JWT_SECRET || 'your_jwt_secret_key';

function generateToken(users) {
  return jwt.sign({ email: users.email }, JWT_SECRET, { expiresIn: '1h' });
}

module.exports = { generateToken };
