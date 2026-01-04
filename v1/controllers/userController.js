const pool = require("../db/connection");
const bcrypt = require("bcryptjs");
const jwt = require("jsonwebtoken");
const dotenv = require("dotenv");
const {
  registerschema,
  updateUserPasswordSchema,
} = require("../helpers/validators/schema");
const {
  createrNewUser,
  checkEmailExists,
  loginUser,
  updateUserJWTToken,
  getUserDataQuery,
  addPatient,
  getUserPassword,
  updateUserPassword,
  storeOtpForgotPassword,
  updateUserPasswordByEmail,
} = require("../queries/userQueries");
const { missingBody, unauthorized } = require("../utils/errors");

dotenv.config();

const { callingForgotPasswordMail } = require("../utils/mail");
const hospitalPool = require("../db/hospitalConnection");
const { ROLES_LIST } = require("../utils/patientUtils");

const saltRounds = 10;


// User register
const register = async (req, res) => {
  const connection = await pool.getConnection(); // Get a connection for transaction
  let hospitalConnection;
  try {
    hospitalConnection = await hospitalPool.getConnection();
    await connection.beginTransaction(); // Start transaction




    const reqBodyData = req.body;

    // const validateResult = await registerschema.validateAsync(reqBodyData);
    const { name, email, password , role, state, city, dob,phoneNumber,gender} = req.body;

    // If role is hospital, check email in hospital DB
    let hospitalID = null;
    if (role === 'hospital') {
      const checkHospitalEmailQuery = 'SELECT id, hospitalID ,role FROM users WHERE email = ? AND isDeleted = 0';
      const [hospitalEmailExists] = await hospitalConnection.query(checkHospitalEmailQuery, [email]);
      //9999 is role admin
      if (hospitalEmailExists?.length > 0 ) {
        if(hospitalEmailExists[0]?.role === 9999){
          hospitalID = hospitalEmailExists[0].hospitalID;
        }else{
          await connection.rollback();
        connection.release();
        return res.status(400).json({ message: "Your Role is not Admin In Hospital Dashboard" });
        }
      }else{
        await connection.rollback();
        connection.release();
        return res.status(400).json({ message: "User Not Found In Hospital Dashboard" });
      }
    }


    // Check if email already exists
    const [emailExists] = await connection.query(checkEmailExists, [email]);

    if (emailExists.length >= 1) {
      await connection.rollback();
      connection.release();
      return res.status(400).json({ message: "Email already exists" });
    }

    const hashedPassword = await bcrypt.hash(password, saltRounds);

    const [result] = await connection.query(createrNewUser, [
      name,
      email,
      hashedPassword,
      role,
      hospitalID,
      state || null, // Handle optional state
      city || null,
    ]);

    const userId = result.insertId;
const createPatient = `INSERT INTO patients (pName, dob, phoneNumber, gender, addedBy, isDelete)
VALUES (?, ?, ?, ?, ?,  0)`
    // If role is homecarepatient, insert into patients table
    if (role === 'homecarepatient') {
      await connection.query(createPatient, [
        name,
        dob || null,
        phoneNumber || null,
        gender || null,
        userId,
      ]);
    }

    //after create admin user in vitalz db get staff info from hospital db
     if(role === 'hospital'){
     

      const hospitalStaff = `SELECT * FROM users WHERE hospitalID = ? AND role IN (?)`;

      const rolesdata = [
        ROLES_LIST.doctor,
        ROLES_LIST.headNurse,
        ROLES_LIST.nurse,
      ];
      
     
      
      const [usersData] = await hospitalConnection.query(hospitalStaff, [hospitalID,rolesdata]);
      

      if (usersData?.length > 0) {
        for (const user of usersData) {
          const { email, password, firstName, lastName, role, hospitalID, state, city, address } = user;
      
          
          // Check if email already exists in usersData
          const emailCheck = "SELECT * FROM users WHERE email = ?"
          const [emailExists] = await connection.query(emailCheck, [email]); 
         
          
          if (emailExists?.length > 0) {
            // Skip if email already exists
            continue;
          } else {
            // Merge firstName and lastName
            const name = `${firstName} ${lastName}`;
            
            // SQL query to insert new user
            const insertQuery = `
              INSERT INTO users (
                email, 
                password, 
                name, 
                role, 
                hospitalID, 
                state, 
                city, 
                address,
                createdOn
              ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
            `;
            
            // Current timestamp for addedOn
            const currentTimestamp = new Date();
            
            // Execute insert query
            await connection.query(insertQuery, [
              email,
              password,
              name,
              role,
              hospitalID,
              state,
              city,
              address,
              currentTimestamp
              
            ]);
          }
        }
        
      } 
      
    }

    await connection.commit();
    connection.release();

    // Generate JWT token
    const token = jwt.sign({ userId, email }, process.env.JWT_SECRET, {
      expiresIn: "1h",
    });

    res.status(201).json({
      message: "success",
      userId,
      token,
    });
  } catch (error) {
    await connection.rollback();
    console.error("Registration error:", error);
    if (error.isJoi) {
      return res
        .status(400)
        .json({ message: "Validation error", error: error.details[0].message });
    }
    return res
      .status(500)
      .json({ message: "An error occurred during registration" });
  } finally {
    if (hospitalConnection) hospitalConnection.release();
    connection.release();
  }
};

//user login
const login = async (req, res) => {
  try {
    const { email, password } = req.body;
    if (!email) return res.status(400).json({ error: "Please provide email" });
    if (!password)
      return res.status(400).json({ error: "Please provide password" });

    const [rows] = await pool.query(loginUser, [email]);

    if (rows?.length === 0) {
      return res.status(400).json({ message: "User not found" });
    }

    const user = rows[0];
    const userID = user.id;

    if (!user.password) {
      return res.status(400).json({
        message: "Please Click On Forgot Password And Set New Passwoord",
      });
    }
    const match = await bcrypt.compare(password, user.password);
    if (!match) {
      return res.status(400).json({ message: "Invalid password" });
    }

    // Check role-based conditions
    let hasDevice = false;
    let hasHub = false;
    let deviceCode = null; // To store device code for non-hospital users

    if (user.role === 'individual' || user.role === 'homecarepatient' ) {
      // Check if the individual user has a device
      const [deviceRows] = await pool.query(
        "SELECT id, code FROM devices WHERE userId = ? AND active = 1 LIMIT 1",
        [userID]
      );
      hasDevice = deviceRows.length > 0;
      if (hasDevice) {
        deviceCode = deviceRows[0].code; // Store device code
      }
    } else if (user.role === 'hospital') {
      // Check if the hospital user has a hub
      const [hubRows] = await pool.query(
        "SELECT id FROM hubs WHERE userId = ? LIMIT 1",
        [userID]
      );
      hasHub = hubRows.length > 0;

      // Check if the hospital user has a device
      const [deviceRows] = await pool.query(
        "SELECT id FROM devices WHERE userId = ? AND active = 1 LIMIT 1",
        [userID]
      );
      hasDevice = deviceRows.length > 0;
    }else if (user.role === 'patient') {
      // Query patients table for patient details where addedBy = userID
      const [patientRows] = await pool.query(
        'SELECT id, pName, dob, phoneNumber, gender, weight, height, age, addedOn, lastModified, addedBy, photo, isDelete, hospitalUserId, assignedDevice FROM patients WHERE addedBy = ? LIMIT 1',
        [userID]
      );
      
      if (patientRows.length > 0) {
        patientDetails = patientRows[0];
        // Set hasDevice based on assignedDevice
        hasDevice = patientDetails.assignedDevice && patientDetails.assignedDevice.trim() !== '';
        if (hasDevice) {
          deviceCode = patientDetails.assignedDevice; // Use assignedDevice as device code
        }
      }
    }

    // Include userID in the JWT payload
    const token = jwt.sign(
      { email: user.email, userID: user.id },
      process.env.JWT_SECRET,
      { expiresIn: "60d" }
    );

    //update JWT token in database

    await pool.query(updateUserJWTToken, [token, userID]);

    // Exclude password from the response
    const {
      password: userPassword,
      token: userToken,
      ...userWithoutPassword
    } = user;

    // Exclude password and token from each profile

    userWithoutPassword.token = token;

    if (user.role === 'individual'  || user.role === 'homecarepatient') {
      userWithoutPassword.hasDevice = hasDevice;
      if (hasDevice) {
        userWithoutPassword.deviceCode = deviceCode; // Include device code
      }
    } else if (user.role === 'hospital') {
      userWithoutPassword.hasHub = hasHub;
      userWithoutPassword.hasDevice = hasDevice;
    }else if (user.role === 'patient') {
      userWithoutPassword.hasDevice = hasDevice;
      if (patientDetails) {
        userWithoutPassword.patientDetails = patientDetails;
      }
      if (hasDevice) {
        userWithoutPassword.deviceCode = deviceCode; // Include device code
      }
    }

    // Structure the response
    const responseData = {
      user: userWithoutPassword,
    };

    // console.log("responseData",responseData)
    res.status(200).json({ message: "success", data: responseData, token });
  } catch (error) {
    return unauthorized(res, error.message);
  }
};

const getloginuserdata = async (req, res) => {
  try {
    const userID = req.userID;

    const [rows] = await pool.query(getUserDataQuery, [userID]);
    if (rows?.length === 0) {
      return res.status(404).json({ error: "User not found" });
    }

    let user = rows[0];
    const token = user.token;

     // Check role-based conditions
     let hasDevice = false;
     let hasHub = false;
 
     if (user.role === 'individual') {
       // Check if the individual user has a device
       const [deviceRows] = await pool.query(
         "SELECT id FROM devices WHERE userId = ? AND active = 1 LIMIT 1",
         [userID]
       );
       hasDevice = deviceRows.length > 0;
     } else if (user.role === 'hospital') {
       // Check if the hospital user has a hub
       const [hubRows] = await pool.query(
         "SELECT id FROM hubs WHERE userId = ? LIMIT 1",
         [userID]
       );
       hasHub = hubRows.length > 0;
 
       // Check if the hospital user has a device
       const [deviceRows] = await pool.query(
         "SELECT id FROM devices WHERE userId = ? AND active = 1 LIMIT 1",
         [userID]
       );
       hasDevice = deviceRows.length > 0;
     }


    // Exclude password from the response
    const {
      password: userPassword,
      token: userToken,
      ...userWithoutPassword
    } = user;

    // Exclude password and token from each profile

    userWithoutPassword.token = token;

    if (user.role === 'individual') {
      userWithoutPassword.hasDevice = hasDevice;
    } else if (user.role === 'hospital') {
      userWithoutPassword.hasHub = hasHub;
      userWithoutPassword.hasDevice = hasDevice;
    }

    

    // Structure the response
    const responseData = {
      user: userWithoutPassword,
    };

    // console.log("userWithoutPassword",userWithoutPassword)
    res.status(200).json({ message: "success", data: responseData, token });
  } catch (error) {
    // Handle error
    return unauthorized(res, error.message);
  }
};

// change password method:POST
const changePassword = async (req, res) => {
  try {
    const userId = req.params.id;
    const { oldPassword, newPassword } = req.body;

    if (!oldPassword || !newPassword)
      return missingBody(res, "OldPassword and NewPassword are Required");

    // Validate request body
    const { error } = updateUserPasswordSchema.validate({
      password: newPassword,
    });
    if (error) {
      return missingBody(res, error.message);
    }
    // Retrieve current password from the database
    const currentPasswordHash = await getUserPassword(userId);

    // Check if old password is correct
    if (oldPassword) {
      const isOldPasswordMatch = await bcrypt.compare(
        oldPassword,
        currentPasswordHash
      );
      if (!isOldPasswordMatch) {
        return missingBody(res, "Old password is incorrect");
      }
    }

    // Check if new password is different from the old password
    if (newPassword) {
      const isSamePassword = oldPassword
        ? await bcrypt.compare(newPassword, currentPasswordHash)
        : false;
      if (isSamePassword) {
        return missingBody(
          res,
          "New password cannot be the same as the old password"
        );
      }

      // Hash new password
      const hashedPassword = await bcrypt.hash(newPassword, saltRounds);

      //query part below
      await pool.query(updateUserPassword, [hashedPassword, userId]);

      return res.status(200).json({ message: "success" });
    }
  } catch (error) {
    console.error("Error updating user profile:", error);
    return missingBody(res, error.message);
  }
};

//forgot password methodPOST
const sendotpforgotpassword = async (req, res) => {
  try {
    const { email } = req.body;
    if (!email) return missingBody(res, "Email is Required");

    //checking email exist in database or not
    const [emailExist] = await pool.query(checkEmailExists, [email]);
    //if not exist email throw error
    if (emailExist?.length === 0)
      return res.status(400).json({ error: "Email not Registered" });

    //generate 6 digit otp
    const otp = Math.floor(100000 + Math.random() * 900000).toString();

    //query part below
    await pool.query(storeOtpForgotPassword, [otp, email]);

    await callingForgotPasswordMail({ otp, userEmail: email });

    return res.status(200).json({ message: "success", otp: otp });
  } catch (error) {
    return missingBody(res, error.message);
  }
};

//forgot password methodPOST
const forgotPassword = async (req, res) => {
  try {
    const { password, email, otp } = req.body;
    if (!password || !email || !otp)
      return missingBody(res, "Email Password,otp are Required");

    //checking email exist in database or not
    const [emailExist] = await pool.query(checkEmailExists, [email]);
    //if not exist email throw error
    if (emailExist?.length === 0)
      return res.status(400).json({ error: "Incorrect Email" });

    //validate otp
    const savedOTP = emailExist[0].otp;
    if (savedOTP != otp)
      return res.status(400).json({ error: "Incorrect OTP" });

    // Validate request body
    const { error } = updateUserPasswordSchema.validate({ password });
    if (error) {
      return missingBody(res, error.message);
    }

    // Hash new password
    const hashedPassword = await bcrypt.hash(password, saltRounds);

    //query part below
    await pool.query(updateUserPasswordByEmail, [hashedPassword, email]);

    return res.status(200).json({ message: "Password changed successfully" });
  } catch (error) {
    return missingBody(res, error.message);
  }
};


const validateAbhaId = async (req, res) => {
  const { abhaId, role } = req.body;

  if (role !== 'patient') {
    return res.status(400).json({ message: 'Only patients can have ABHA ID' });
  }

  if (!abhaId || abhaId.length !== 14) {
    return res.status(400).json({ message: 'Invalid ABHA ID length' });
  }

  try {
   
    const [patient] = await hospitalPool.query(
      `SELECT p.email 
      FROM patients p
      JOIN patientTimeLine pt ON p.id = pt.patientID
      WHERE p.pUHID = ? AND pt.patientEndStatus = 21
      LIMIT 1`,
      
      [abhaId]
    );
    
    if (patient.length > 0) {
      return res.status(200).json({ message: 'success', email: patient[0].email });
    } else {
      return missingBody(res, "ABHA ID not found");
    }
  } catch (err) {
    console.error('Error validating ABHA ID:', err);
    return res.status(500).json({ message: 'Internal Server Error' });
  }
};

function mapGender(gender) {
  const genderMap = {
    1: "Male",
    2: "Female",
    3: "Others",
  };
  return genderMap[gender] || "Unknown"; // Default to "Unknown" if invalid
}

const patientSignup = async (req, res) => {
  const { abhaId, email, password, role } = req.body;

  if (!abhaId || !email || !password || !role) {
    return res.status(400).json({ message: 'Missing required fields' });
  }

  try {
    // Check if patient exists in hospital DB
    const [patientRows] = await hospitalPool.query(
      'SELECT * FROM patients WHERE pUHID = ? AND email = ? LIMIT 1',
      [abhaId, email]
    );

    if (patientRows.length === 0) {
      return res.status(404).json({ message: 'Patient not found in hospital records' });
    }

    const patient = patientRows[0];

    

    // Check if user already exists in app DB
    const [userRows] = await pool.query(
      'SELECT * FROM users WHERE email = ? LIMIT 1',
      [email]
    );

    if (userRows.length > 0) {
      return res.status(409).json({ message: 'User already exists' });
    }

    // Hash password
    const hashedPassword = await bcrypt.hash(password, 10);

    // Insert into users table
    const [userResult] = await pool.query(
      'INSERT INTO users (name, email, password, role, hospitalID,  state, city, address, active) VALUES (?, ?, ?, ?, ?, ?, ?, ?,  1)',
      [patient.pName, email, hashedPassword, role, patient.hospitalID, patient.state, patient.city, patient.address]
    );

    const userId = userResult.insertId;

    // Insert into patients table in app DB
    await pool.query(
      'INSERT INTO patients (pName, dob, phoneNumber, gender, weight, height, age,  addedBy, photo, isDelete) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, 0)',
      [
        patient.pName,
        patient.dob,
        patient.phoneNumber,
        mapGender(patient.gender),
        patient.weight,
        patient.height,
        patient.age,
        userId,
        patient.photo,
      ]
    );

    return res.status(201).json({ message: 'success' });
  } catch (error) {
    console.error('Signup error:', error);
    return res.status(500).json({ message: 'Internal Server Error' });
  }
};

const getStatesData = async(req,res) => {
  try {
    const [states] = await hospitalPool.query('SELECT DISTINCT state FROM administrativeRegions ORDER BY state');
    res.json(states.map(row => row.state));
  } catch (error) {
    res.status(500).json({ error: 'Failed to fetch states' });
  }
}

const getDistrictsData =  async(req,res) => {
  const { state } = req.query;
  if (!state) {
    return res.status(400).json({ error: 'State is required' });
  }
  try {
    const [districts] = await hospitalPool.query(
      'SELECT DISTINCT district FROM administrativeRegions WHERE state = ? ORDER BY district',
      [state]
    );
    res.json(districts.map(row => row.district));
  } catch (error) {
    res.status(500).json({ error: 'Failed to fetch districts' });
  }
}
module.exports = {
  register,
  login,
  getloginuserdata,
  changePassword,
  sendotpforgotpassword,
  forgotPassword,
  validateAbhaId,
  patientSignup,
  getStatesData,
  getDistrictsData
};
