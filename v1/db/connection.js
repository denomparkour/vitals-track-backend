const mysql = require('mysql2');
const dotenv = require('dotenv');

dotenv.config();

const pool = mysql.createPool({
  host: process.env.SQL_AWS_ADDRESS,
  user: process.env.SQL_AWS_USER,
  password: process.env.SQL_AWS_PASSWORD,
  database: process.env.SQL_AWS_DATABASE,
}).promise();

console.log("Connected to the database");

module.exports = pool;

