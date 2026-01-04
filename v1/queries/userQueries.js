const pool = require("../db/connection");
const bcrypt = require("bcryptjs");
const createrNewUser =
  "INSERT INTO users (name,email,password, role, hospitalID,state,city) VALUES (?, ?, ?, ?, ?, ?, ?)";
const checkEmailExists = "SELECT email, otp FROM users WHERE email = ?";
const addPatient =
  "INSERT INTO patients(gender,weight,height,pName,phoneNumber,email,addedBy) VALUES(?,?,?,?,?,?,?)";
const loginUser = "SELECT * FROM users WHERE email = ?";
const updateUserJWTToken = "UPDATE users SET token = ? WHERE id = ?";
const getUserDataQuery = "SELECT * FROM users WHERE id = ?";

const getUserPassword = async (userId) => {
  const [user] = await pool.query("SELECT password FROM users WHERE id = ?", [
    userId,
  ]);
  if (user?.length === 0) {
    throw new Error("User not found");
  }
  return user[0].password;
};
const updateUserPassword = "UPDATE users SET password = ? WHERE id = ?";

const storeOtpForgotPassword = "UPDATE users SET otp = ? WHERE email = ?";
const updateUserPasswordByEmail =
  "UPDATE users SET password = ? WHERE email = ?";

module.exports = {
  checkEmailExists,
  createrNewUser,
  addPatient,
  loginUser,
  updateUserJWTToken,
  getUserDataQuery,
  updateUserPassword,
  getUserPassword,
  storeOtpForgotPassword,
  updateUserPasswordByEmail,
};
