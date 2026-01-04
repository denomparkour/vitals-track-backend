const pool = require("../db/connection");
const hospitalPool = require("../db/hospitalConnection");
const dotenv = require("dotenv");
const { missingBody } = require("../utils/errors");

dotenv.config();

const dayjs = require("dayjs"); // Install with `npm install dayjs`
const utc = require("dayjs/plugin/utc");
const timezone = require("dayjs/plugin/timezone");
const {
  addPatientQuery,
  checkPatientExists,
  getAllpatientsByAddedBy,
  deletePatientPofile,
  getcurrentprofileQuery,
  getAllpatientsByHospitalId,
  getheadnursepatientsquery,
} = require("../queries/patientQueries");

dayjs.extend(utc);

// =============aws s3 bucket==================
const { getSignedUrl } = require("@aws-sdk/s3-request-presigner");

const crypto = require("crypto");

const {
  S3Client,
  PutObjectCommand,
  GetObjectCommand,
} = require("@aws-sdk/client-s3");
const { ROLES_LIST, SCOPE_LIST } = require("../utils/patientUtils");
const { getUserDataQuery } = require("../queries/userQueries");

const s3Client = new S3Client({
  region: process.env.AWS_BUCKET_REGION,
  credentials: {
    accessKeyId: process.env.AWS_ACCESS_KEY,
    secretAccessKey: process.env.AWS_SECRET_KEY,
  },
});

const generateFileName = (bytes = 16) =>
  crypto.randomBytes(bytes).toString("hex");

const getuserScopesDepartment =
  "SELECT scope ,departmentID from users where id=?";

//common function
async function getUserScopes(userID) {
  try {
    const [userScopes] = await hospitalPool.query(getuserScopesDepartment, [
      userID,
    ]);
    if (!userScopes.length) throw new Error("Scopes Not Found");

    const scopes = userScopes[0].scope.split("#");
    let pTypes = [];

    if (scopes.includes(SCOPE_LIST.inpatient.toString())) pTypes.push(2);
    if (scopes.includes(SCOPE_LIST.outpatient.toString())) pTypes.push(1);
    if (scopes.includes(SCOPE_LIST.triage.toString())) pTypes.push(3);

    if (pTypes.length === 0) throw new Error("No valid pType found");

    return {
      departmentID: userScopes[0].departmentID,
      pTypes,
    };
  } catch (err) {
    throw new Error(err.message);
  }
}

const addPatient = async (req, res) => {
  try {
    const userId = req.userID;
    const reqFile = req.file;
    const { pName, dob, phoneNumber, gender, weight, height, age } = req.body;

    // Validate required fields
    if (!pName || !phoneNumber || (!dob && !age)) {
      return res.status(400).json({
        message: "Name, phone number, and either age or DOB are required",
      });
    }

    // Check if patient already exists with name and mobile number
    const [patientExists] = await pool.query(checkPatientExists, [
      pName,
      phoneNumber,
    ]);
    if (patientExists.length >= 1) {
      return res.status(400).json({ message: "Patient already exists" });
    }

    let photo = null;

    const file = reqFile;
    let fileName = null;
    if (file) {
      if (file.mimetype !== "image/png" && file.mimetype !== "image/jpeg") {
        throw new Error("Only PNG and JPEG images allowed");
      }

      // Generate a unique filename for the uploaded file
      fileName = generateFileName();
      const uploadParams = {
        Bucket: process.env.AWS_BUCKET_NAME,
        Body: file.buffer,
        Key: fileName,
        ContentType: file.mimetype,
      };

      // Upload file to AWS S3
      await s3Client.send(new PutObjectCommand(uploadParams));
      photo = fileName;
    }

    // Insert patient data into the database
    const [result] = await pool.query(addPatientQuery, [
      pName,
      dob || null,
      phoneNumber,
      gender || null,
      weight || null,
      height || null,
      age || null,
      userId, // addedBy
      photo || null,
    ]);

    return res.status(201).json({
      message: "Patient added successfully",
      patientId: result.insertId,
    });
  } catch (error) {
    console.error("Error adding patient:", error);
    return res
      .status(500)
      .json({ message: "An error occurred while adding the patient" });
  }
};

const editProfile = async (req, res) => {
  try {
    const reqFile = req.file;
    const patientID = req.params.id;
    const { pName, dob, phoneNumber, gender, weight, height, age } = req.body;

    // Validate required fields
    if (!patientID) {
      return res.status(400).json({ message: "Patient ID is required" });
    }

    // Fetch existing patient details
    const [existingPatient] = await pool.query(
      `SELECT * FROM patients WHERE id = ?`,
      [patientID]
    );
    if (existingPatient.length === 0) {
      return res.status(404).json({ message: "Patient not found" });
    }

    const patientData = existingPatient[0];

    // Retain old values if new values are not provided
    const updatedPName = pName || patientData.pName;
    const updatedDob = dob || patientData.dob;
    const updatedPhoneNumber = phoneNumber || patientData.phoneNumber;
    const updatedGender = gender || patientData.gender;
    const updatedWeight = weight || patientData.weight;
    const updatedHeight = height || patientData.height;
    const updatedAge = age || patientData.age;
    let updatedPhoto = patientData.photo;

    if (reqFile) {
      if (
        reqFile.mimetype !== "image/png" &&
        reqFile.mimetype !== "image/jpeg"
      ) {
        return res
          .status(400)
          .json({ message: "Only PNG and JPEG images are allowed" });
      }

      // Generate unique filename
      const fileName = generateFileName();
      const uploadParams = {
        Bucket: process.env.AWS_BUCKET_NAME,
        Body: reqFile.buffer,
        Key: fileName,
        ContentType: reqFile.mimetype,
      };

      // Upload new profile picture to AWS S3
      await s3Client.send(new PutObjectCommand(uploadParams));
      updatedPhoto = fileName;
    }

    // Update patient information
    const updateQuery = `
      UPDATE patients 
      SET pName = ?, dob = ?, phoneNumber = ?, gender = ?, weight = ?, height = ?, age = ?, photo = ?, lastModified = NOW()
      WHERE id = ?
    `;

    await pool.query(updateQuery, [
      updatedPName,
      updatedDob,
      updatedPhoneNumber,
      updatedGender,
      updatedWeight,
      updatedHeight,
      updatedAge,
      updatedPhoto,
      patientID,
    ]);

    return res
      .status(200)
      .json({ message: "Patient profile updated successfully" });
  } catch (error) {
    console.error("Error updating patient profile:", error);
    return res.status(500).json({
      message: "An error occurred while updating the patient profile",
    });
  }
};

const deletepatientprofile = async (req, res) => {
  try {
    const patientID = req.params.id;
    const userID = req.userID;

    if (!patientID) {
      return res.status(400).json({ message: "Patient ID is required" });
    }

    // Check if the patient exists before attempting to delete
    const [existingPatient] = await pool.query(
      `SELECT id FROM patients WHERE id = ?`,
      [patientID]
    );
    if (existingPatient.length === 0) {
      return res.status(404).json({ message: "Patient not found" });
    }

    await pool.query(deletePatientPofile, [patientID]);
    const data = await getPatientsByAddedBy(userID);

    return res.status(200).json({
      message: "Patient profile deleted successfully",
      patients: data,
    });
  } catch (error) {
    console.error("Error deleting patient profile:", error);
    return res.status(500).json({
      message: "An error occurred while deleting the patient profile",
    });
  }
};

async function getnursepatients(hospitalID, email, role) {
  try {
    let results;
    let departmentID, pTypes;
    let wardID = null; // Initialize wardID
    const today = new Date().toISOString().split("T")[0];
    const hospitalemail = "select * from users where email = ?";
    const [gethospitaluserInfo] = await hospitalPool.query(hospitalemail, [
      email,
    ]);
    const userID = gethospitaluserInfo[0].id;

    if (role == ROLES_LIST.headNurse) {
      ({ departmentID, pTypes } = await getUserScopes(userID));
    } else if (Number(role) === ROLES_LIST.nurse) {
      const [schedules] = await hospitalPool.query(
        `SELECT * FROM staffSchedules 
     WHERE userID = ? AND hospitalID = ? AND ? BETWEEN fromDate AND toDate 
     ORDER BY id DESC
     LIMIT 1`,
        [userID, hospitalID, today]
      );

      console.log("schedules", userID, hospitalID, today);
      console.log("schedules", schedules);
      if (!schedules.length) return []; // if there is no schedule for that nurse

      const schedule = schedules[0];
      departmentID = schedule.departmentID;
      pTypes = schedule.scope === 2 ? 1 : 2;

      if (schedule.scope !== 2) {
        wardID = schedule.wardID; // Set wardID for scope 1
      }
    }

    let queryParams = [departmentID, pTypes, departmentID, pTypes, hospitalID];
    let query = getheadnursepatientsquery;

    if (wardID) {
      query = `
          ${getheadnursepatientsquery}
          AND pt.wardID = ?
        `;
      queryParams.push(wardID);
    }
    // Fetch dashboard counts with pType filter
    const [patientresults] = await hospitalPool.query(query, queryParams);

    const vitatrackPatientsquery =
      "select * from patients where hospitalID = ?";
    const [vitatrackPatientsInfo] = await pool.query(vitatrackPatientsquery, [
      hospitalID,
    ]);

    console.log("patientresults", patientresults);
    console.log("vitatrackPatientsInfo", vitatrackPatientsInfo);


    if (patientresults?.length > 0 && vitatrackPatientsInfo?.length > 0) {
      const vitatrackPatients = vitatrackPatientsInfo;
    
      const filteredArray2 = vitatrackPatients.filter((item2) =>
        patientresults.some(
          (item1) =>
            item1.pName === item2.pName &&
            item1.phoneNumber === item2.phoneNumber &&
            item1.hospitalID === item2.hospitalID
        )
      );
    
      return filteredArray2;
    }

  } catch (err) {
    throw new Error(err.message);
  }
}

async function getPatientsByAddedBy(userId, role) {
  let patients;

  if (role === "hospital") {
    // Get user info to extract hospitalID
    const [userInfo] = await pool.query(getUserDataQuery, [userId]);
    const hospitalID = userInfo[0]?.hospitalID;

    if (!hospitalID) {
      throw new Error("Hospital ID not found for the user.");
    }

    // Get all patients by hospital ID
    [patients] = await pool.query(getAllpatientsByHospitalId, [hospitalID]);
  } else {
    // Get patients added by the specific user
    [patients] = await pool.query(getAllpatientsByAddedBy, [userId]);
  }

  // Generate signed URLs for photos
  await Promise.all(
    patients.map(async (patient) => {
      if (patient.photo) {
        try {
          patient.photo = await getSignedUrl(
            s3Client,
            new GetObjectCommand({
              Bucket: process.env.AWS_BUCKET_NAME,
              Key: patient.photo,
            })
          );
        } catch (error) {
          console.error(
            `Error generating signed URL for ${patient.photo}:`,
            error
          );
          patient.photo = null;
        }
      }
    })
  );

  return patients;
}

const getpatients = async (req, res) => {
  try {
    const userId = req.userID;
    const role = req.params.role;
    console.log("role", role);
    const [usersData] = await pool.query(getUserDataQuery, [userId]);
    const hospitalID = usersData[0].hospitalID;
    const email = usersData[0].email;

    if (role == "hospital") {
      const data = await getPatientsByAddedBy(userId, role);
     
      res.status(200).json({ message: "success", patients: data });
    } else if (role == ROLES_LIST.headNurse || role == ROLES_LIST.nurse) {
      const data = await getnursepatients(hospitalID, email, role);
      
      res.status(200).json({ message: "success", patients: data });
    } else {
      const data = await getPatientsByAddedBy(userId, role);
     
      res.status(200).json({ message: "success", patients: data });
    }
  } catch (error) {
    console.error("Error fetching patients:", error);
    return res
      .status(500)
      .json({ message: "An error occurred while getting patients" });
  }
};

const getcurrentprofile = async (req, res) => {
  try {
    const patientId = req.params.id;
    const [result] = await pool.query(getcurrentprofileQuery, [patientId]);
    const patientData = result && result[0];
    console.log("patientData", patientData);
    // Generate signed URL for profile image, if available
    let photo = null;
    if (patientData.photo) {
      try {
        imageURL = await getSignedUrl(
          s3Client,
          new GetObjectCommand({
            Bucket: process.env.AWS_BUCKET_NAME,
            Key: patientData.photo,
          })
        );
        patientData.photo = imageURL;
      } catch (error) {
        console.error("Error generating signed URL:", error);
      }
    }

    res.status(200).json({ message: "success", patient: patientData });
  } catch (error) {
    return res
      .status(500)
      .json({ message: "An error occurred while get patients" });
  }
};

module.exports = {
  addPatient,
  getpatients,
  editProfile,
  deletepatientprofile,
  getcurrentprofile,
};
