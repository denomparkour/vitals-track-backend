const mysql = require('mysql2');
const dotenv = require('dotenv');

dotenv.config();

// =========for hospital dashboard=====
const hospitalPool = mysql.createPool({
  host: process.env.SQL_AWS_ADDRESS,
  user: process.env.SQL_AWS_USER,
  password: process.env.SQL_AWS_PASSWORD,
  database: process.env.SQL_AWS_DATABASE_HOSPITAL_DASHBOARD,
}).promise();

console.log("Connected to the hospital db");

module.exports =  hospitalPool ;