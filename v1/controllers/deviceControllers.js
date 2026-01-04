const pool = require("../db/connection");
const dotenv = require("dotenv");
const { missingBody } = require("../utils/errors");

dotenv.config();

const dayjs = require("dayjs"); // Install with `npm install dayjs`
const utc = require("dayjs/plugin/utc");
const timezone = require("dayjs/plugin/timezone");
const {
  deviceExistQuery,
  insertDeviceQuery,
  getregisterDevicesQuery,
  hubExistQuery,
  insertHubQuery,
  gethubsQuery,
  deletehubQuery,
  deletedeviceQuery,
  gethubdevicesQuery,
} = require("../queries/deviceQueries");
const { ROLES_LIST } = require("../utils/patientUtils");

dayjs.extend(utc);

const addHub = async (req, res) => {
  try {
    const { hubMacId, hubcode } = req.body;
    const userID = req.userID;

    if (!hubMacId)
      return res.status(400).json({ message: "Please provide hubMacId" });

    // Check if deviceCode exists
    const [isHubExist] = await pool.query(hubExistQuery, [hubMacId]);

    if (isHubExist.length > 0) {
      return res.status(400).json({ message: "hubMacId already exists" });
    }

    // Insert the device
    await pool.query(insertHubQuery, [hubMacId, hubcode || null, userID]);

    return res.status(201).json({ message: "Hub registered successfully" });
  } catch (error) {
    console.error("Error in addHub:", error); // Logs the error
    return res
      .status(500)
      .json({ message: "Internal server error", error: error.message });
  }
};

const getHubs = async (req, res) => {
  try {
    let userId = req.userID;
    if (!userId)
      return res.status(400).json({ message: "Please provide userId" });

    const [userData] = await pool.query("SELECT * FROM users WHERE id=?", [
      userId,
    ]);
    //USER is doctor or nurse or hod
    if (Object.values(ROLES_LIST).includes(Number(userData[0].role))) {
      const hospitalID = userData[0].hospitalID;
      const [findHubsUserID] = await pool.query(
        `SELECT id FROM users WHERE role='hospital' AND hospitalID = ? order by id desc`,
        [hospitalID]
      );
      userId = findHubsUserID[0].id;
    }

    const [result] = await pool.query(gethubsQuery, [userId]);
    const data = result;
    return res.status(200).json({ message: "success", data });
  } catch (error) {
    return res.status(500).json({ message: "Internal server error" });
  }
};

const getHubdevices = async (req, res) => {
  try {
    let userId = req.userID;
    const hubId = req.params.hubid;

    if (!userId || !hubId)
      return res.status(400).json({ message: "Please provide userId" });

    const [userData] = await pool.query("SELECT * FROM users WHERE id=?", [
      userId,
    ]);
    //USER is doctor or nurse or hod
    if (Object.values(ROLES_LIST).includes(Number(userData[0].role))) {
      const hospitalID = userData[0].hospitalID;
      const [findHubsUserID] = await pool.query(
        `SELECT id FROM users WHERE role='hospital' AND hospitalID = ? order by id desc`,
        [hospitalID]
      );
      userId = findHubsUserID[0].id;
    }
    const [result] = await pool.query(gethubdevicesQuery, [userId, hubId]);
    const data = result;

    return res.status(200).json({ message: "success", data });
  } catch (error) {
    return res.status(500).json({ message: "Internal server error" });
  }
};

const deletehub = async (req, res) => {
  try {
    const userId = req.userID;
    const rowId = req.params.rowid;

    if (!userId || !rowId) {
      return res.status(400).json({
        message: "Missing required fields: userId or rowId",
      });
    }

    const [result] = await pool.query(deletehubQuery, [userId, rowId]);

    if (result.affectedRows === 0) {
      return res.status(404).json({
        message: "No matching record found to delete",
      });
    }

    return res.status(200).json({ message: "Deleted successfully" });
  } catch (error) {
    console.error("Error deleting hub record:", error);
    return res.status(500).json({ message: "Internal server error" });
  }
};

const deletedevice = async (req, res) => {
  try {
    const userId = req.userID;
    const rowId = req.params.rowid;

    if (!userId || !rowId) {
      return res.status(400).json({
        message: "Missing required fields: userId or rowId",
      });
    }

    const [result] = await pool.query(deletedeviceQuery, [userId, rowId]);

    if (result.affectedRows === 0) {
      return res.status(404).json({
        message: "No matching record found to delete",
      });
    }

    return res.status(200).json({ message: "Deleted successfully" });
  } catch (error) {
    console.error("Error deleting hub record:", error);
    return res.status(500).json({ message: "Internal server error" });
  }
};

const registerIndividualDevice = async (req, res) => {
  try {
    console.log("Checking if device exists...");

    const { macId, code, hubID, invoiceNumber, purchaseDate, role } = req.body;
    const userID = req.userID;
    console.log(
      "object",
      macId,
      code,
      hubID,
      invoiceNumber,
      purchaseDate,
      role
    );
    // Validation
    if (!code)
      return res.status(400).json({
        message: "Please provide  macId or Device Code",
      });

    if (!userID)
      return res.status(400).json({ message: "Please provide User ID" });

    if (role === "patient") {
      // Step 1: Check if user exists and get their hospitalID
      const [user] = await pool.query(
        "SELECT hospitalID FROM users WHERE id = ?",
        [userID]
      );
      if (user.length === 0) {
        return res.status(404).json({ message: "User not found" });
      }
      const hospitalID = user[0].hospitalID;

      if (!hospitalID) {
        return res
          .status(400)
          .json({ message: "User is not associated with any hospital" });
      }

      // Step 2: Find hospital user with role = 'hospital' for the hospitalID
      const [hospitalUser] = await pool.query(
        "SELECT id FROM users WHERE hospitalID = ? AND role = 'hospital'",
        [hospitalID]
      );
      if (hospitalUser.length === 0) {
        return res
          .status(404)
          .json({ message: "No hospital user found for this hospital" });
      }
      const hospitalUserId = hospitalUser[0].id;

      // Step 3: Check if device exists under hospital user
      // if we are giving device to a patient , that device not present in hospital?
      // const [deviceExist] = await pool.query(
      //   "SELECT code FROM devices WHERE userId = ? AND code = ?",
      //   [hospitalUserId, code]
      // );
      // if (deviceExist.length === 0) {
      //   return res.status(404).json({ message: "Device not found in hospital inventory" });
      // }

      // Step 4: Check if patient already has an assigned device
      const [patient] = await pool.query(
        "SELECT id, assignedDevice FROM patients WHERE addedBy = ?",
        [userID]
      );
      if (patient.length === 0) {
        return res.status(404).json({ message: "Patient not found" });
      }
      if (patient[0].assignedDevice) {
        return res
          .status(400)
          .json({ message: "Patient already has an assigned device" });
      }

      // Step 5: Update patients table with assignedDevice
      await pool.query(
        "UPDATE patients SET assignedDevice = ? WHERE addedBy = ?",
        [code, userID]
      );

      return res
        .status(201)
        .json({ message: "Device assigned to patient successfully" });
    } else {
      // Check if deviceCode exists
      const [isDeviceExist] = await pool.query(deviceExistQuery, [code]);

      if (isDeviceExist.length > 0) {
        return res.status(400).json({ message: "Device Code already exists" });
      }

      // Check if hubID is provided and validate device limit
      if (hubID) {
        // Verify if hub exists
        const [hubExists] = await pool.query(
          "SELECT id FROM hubs WHERE id = ?",
          [hubID]
        );
        if (hubExists.length === 0) {
          return res.status(404).json({ message: "Hub not found" });
        }

        // Check the number of devices already linked to the hub
        const [deviceCount] = await pool.query(
          "SELECT COUNT(*) as count FROM devices WHERE hubID = ? AND active = 1",
          [hubID]
        );
        if (deviceCount[0].count >= 10) {
          return res
            .status(400)
            .json({
              message: "Hub has reached the maximum limit of 10 devices",
            });
        }
      }

      // Insert the device
      await pool.query(insertDeviceQuery, [
        invoiceNumber || null,
        purchaseDate || null,
        code,
        macId || null,
        hubID || null,
        userID,
      ]);

      return res
        .status(201)
        .json({ message: "Device registered successfully" });
    }
  } catch (error) {
    console.error("Error registering device:", error);
    return res.status(500).json({ message: "Internal server error" });
  }
};

const getDeviceByUserId = async (req, res) => {
  try {
    const userId = req.userID;
    if (!userId)
      return res.status(400).json({ message: "Please provide userId" });

    const [result] = await pool.query(getregisterDevicesQuery, [userId]);
    const data = result;

    return res.status(200).json({ message: "success", data });
  } catch (error) {
    return res.status(500).json({ message: "Internal server error" });
  }
};

const getPatientDevice = async (req, res) => {
  try {
    const userID = req.userID; // Assuming userID is set by authentication middleware

    // Query the patients table to get the assignedDevice
    const [patient] = await pool.query(
      "SELECT assignedDevice FROM patients WHERE addedBy = ? AND isDelete = 0",
      [userID]
    );

    if (patient.length === 0) {
      return res.status(400).json({ message: "Patient not found" });
    }

    // Prepare response data
    const responseData = {
      assignedDevice: patient[0].assignedDevice || null,
    };

    return res.status(200).json({
      message: "success",
      data: responseData,
    });
  } catch (error) {
    console.error("Error fetching patient device:", error);
    return res.status(500).json({ message: "Internal server error" });
  }
};

const assignDeviceToHospitalPatient = async (req, res) => {
  try {
    const { deviceID, patientID } = req.params;
    // Validate input parameters
    if (!deviceID || !patientID) {
      return res
        .status(400)
        .json({ message: "Device ID and Patient ID are required" });
    }

    // Check if patient exists and has no assigned device
    const [patient] = await pool.query(
      "SELECT hospitalID FROM patients WHERE id = ? AND isDelete = 0 AND ptype IS NULL",
      [patientID]
    );
    if (patient.length === 0) {
      return res
        .status(404)
        .json({ message: "Patient not found or discharged" });
    }
    const hospitalID = patient[0].hospitalID;

    // Check if patient already has an assigned device
    const [patientDeviceCheck] = await pool.query(
      "SELECT assignedDevice FROM patients WHERE id = ? AND assignedDevice IS NOT NULL",
      [patientID]
    );
    if (patientDeviceCheck.length > 0) {
      return res
        .status(400)
        .json({ message: "Patient already has an assigned device" }); // `Patient ${pName} already has an assigned device`
    }

    // Check if device exists, is active, and belongs to the same hospital

    const [device] = await pool.query(
      "SELECT id, code, userId FROM devices WHERE id = ? AND active = 1",
      [deviceID]
    );
    if (device.length === 0) {
      return res.status(404).json({ message: "Device not found or inactive" });
    }

    const deviceCode = device[0].code;

    // Verify device is associated with the same hospital
    const [deviceUser] = await pool.query(
      "SELECT hospitalID FROM users WHERE id = ?",
      [device[0].userId]
    );
    if (deviceUser.length === 0 || deviceUser[0].hospitalID !== hospitalID) {
      return res
        .status(400)
        .json({ message: "Device does not belong to the patient's hospital" });
    }

    // Check if device is already assigned to another patient
    const [deviceAssignedCheck] = await pool.query(
      "SELECT id FROM patients WHERE assignedDevice = ? AND id != ? AND isDelete = 0",
      [deviceCode, patientID]
    );
    if (deviceAssignedCheck.length > 0) {
      return res
        .status(400)
        .json({ message: "Device is already assigned to another patient" });
    }

    // Update patient's assignedDevice
    const [updateResult] = await pool.query(
      "UPDATE patients SET assignedDevice = ?, lastModified = NOW() WHERE id = ?",
      [deviceCode, patientID]
    );

    if (updateResult.affectedRows === 0) {
      return res
        .status(500)
        .json({ message: "Failed to assign device to patient" });
    }

    //  Fetch updated patient details
    const [updatedPatientDetails] = await pool.query(
      `SELECT * FROM patients WHERE id=?`,
      [patientID]
    );

    return res.status(200).json({
      message: "Device assigned to patient successfully",
      patient: updatedPatientDetails[0],
    });
  } catch (err) {
    console.error("Error assignDeviceToHospitalPatient:", err);
    return res.status(500).json({ message: "Internal server error" });
  }
};

const returnDeviceFromHospitalPatient = async (req, res) => {
  try {
    const { deviceID, patientID } = req.params;
    const userID = req.userID;

    // Validate input parameters
    if (!deviceID || !patientID) {
      return res
        .status(400)
        .json({ message: "Device ID and Patient ID are required" });
    }

    // Check if patient exists and is not deleted
    const [patient] = await pool.query(
      "SELECT hospitalID, assignedDevice FROM patients WHERE id = ? AND isDelete = 0 AND ptype IS NULL",
      [patientID]
    );
    if (patient.length === 0) {
      return res
        .status(404)
        .json({ message: "Patient not found or discharged" });
    }

    // Check if device exists and is active
    const [device] = await pool.query(
      "SELECT userId, code , hubID FROM devices WHERE id = ? AND active = 1",
      [deviceID]
    );
    if (device.length === 0) {
      return res.status(404).json({ message: "Device not found or inactive" });
    }
    const deviceCode = device[0].code;
    // Verify the device is assigned to this patient
    if (patient[0].assignedDevice !== deviceCode) {
      return res
        .status(400)
        .json({ message: "Device is not assigned to this patient" });
    }

    // Verify user permission (same hospital)
    const hospitalID = patient[0].hospitalID;
    const [deviceUser] = await pool.query(
      "SELECT hospitalID FROM users WHERE id = ?",
      [device[0].userId]
    );
    if (deviceUser.length === 0 || deviceUser[0].hospitalID !== hospitalID) {
      return res
        .status(403)
        .json({
          message:
            "Unauthorized: Device does not belong to the patient's hospital",
        });
    }

    // Update patient's assignedDevice to NULL
    const [updateResult] = await pool.query(
      "UPDATE patients SET assignedDevice = NULL, lastModified = NOW() WHERE id = ?",
      [patientID]
    );

    if (updateResult.affectedRows === 0) {
      return res
        .status(500)
        .json({ message: "Failed to unassign device from patient" });
    }

    // Insert into deviceNotifications table
    await pool.query(
      `INSERT INTO deviceNotifications (deviceCode, patientId, removedBy, hospitalId, deviceId, hubId)
       VALUES (?, ?, ?, ?, ?, ?)`,
      [deviceCode, patientID, userID, hospitalID, deviceID, device[0].hubID]
    );

    //  Fetch updated patient details
    const [updatedPatientDetails] = await pool.query(
      `SELECT * FROM patients WHERE id=?`,
      [patientID]
    );

    return res.status(200).json({
      message: "Device unassigned from patient successfully",
      patient: updatedPatientDetails[0],
    });
  } catch (err) {
    console.error("Error unassigning device from patient:", err);
    return res.status(500).json({ message: "Internal server error" });
  }
};

const getHospitalAssignedDevices = async (req, res) => {
  try {
    const userID = req.userID;
    // Get the hospital ID for the user
    const [userHospitalId] = await pool.query(
      "SELECT hospitalID FROM users WHERE id =?",
      [userID]
    );
    if (userHospitalId.length === 0) {
      return res.status(404).json({ message: "User or hospital not found" });
    }
    const hospitalID = userHospitalId[0].hospitalID;

    const [assignedDevices] = await pool.query(
      `SELECT d.id AS deviceID, p.*, u.name AS DoctorName
       FROM patients p 
       INNER JOIN devices d ON p.assignedDevice = d.code 
       INNER JOIN users u ON p.addedBy = u.id
       WHERE p.assignedDevice IS NOT NULL 
       AND p.hospitalID = ?
       AND p.isDelete = 0 
       AND d.active = 1;`,
      [hospitalID]
    );
    return res.status(200).json({ message: "success", data: assignedDevices });
  } catch (err) {
    console.error("Error fetching Hospital Assigned Devices :", err);
    return res.status(500).json({ message: "Internal Server Error" });
  }
};

const getHubMacIdFromPatientID = async (req, res) => {
  try {
    const { patientID } = req.params;

    if (!patientID) {
      return res.status(400).json({ message: "Patient ID required" });
    }

    // Step 1: Get the assigned device code for the patient
    const [deviceResult] = await pool.query(
      "SELECT assignedDevice FROM patients WHERE id = ?",
      [patientID]
    );

    if (!deviceResult.length || !deviceResult[0].assignedDevice) {
      return res
        .status(404)
        .json({ message: "Device not Assigned to the patient" });
    }

    const assignedDeviceCode = deviceResult[0].assignedDevice;

    // Step 2: Get the hubMacId using the device code
    const [hubResult] = await pool.query(
      `SELECT hubs.id
       FROM hubs 
       INNER JOIN devices ON hubs.id = devices.hubID 
       WHERE devices.code = ?`,
      [assignedDeviceCode]
    );

    if (!hubResult.length) {
      return res
        .status(404)
        .json({ message: "Hub not found for the given device" });
    }

    return res.status(200).json({ hubMacId: hubResult[0].hubMacId });
  } catch (err) {
    console.error("Error fetching HubMacId From PatientID:", err);
    return res.status(500).json({ message: "Internal Server Error" });
  }
};

const getDeviceNotifications = async (req, res) => {
  try {
    const userID = req.userID;

    // Get the hospital ID for the logged-in hospital user
    const [getHospitalId] = await pool.query(
      `SELECT hospitalID FROM users WHERE id = ? AND role = 'hospital'`,
      [userID]
    );

    // Check if hospital ID is found
    if (!getHospitalId.length) {
      return res
        .status(404)
        .json({ message: "Hospital not found for this user" });
    }

    const hospitalId = getHospitalId[0].hospitalID;

    // Get device notifications for the hospital
    const [deviceNotifications] = await pool.query(
      `SELECT 
         dn.*, 
         p.pName AS patientName, 
         p.phoneNumber, 
         p.age, 
         p.gender,
         p.ptype
       FROM deviceNotifications dn
       LEFT JOIN patients p ON dn.patientId = p.id
       WHERE dn.hospitalId = ?
       ORDER BY dn.addedOn DESC`,
      [hospitalId]
    );

    return res.status(200).json({ data: deviceNotifications });
  } catch (err) {
    console.error("Error fetching getDeviceNotifications:", err);
    return res.status(500).json({ message: "Internal Server Error" });
  }
};

module.exports = {
  addHub,
  getHubs,
  registerIndividualDevice,
  getDeviceByUserId,
  deletehub,
  deletedevice,
  getHubdevices,
  getPatientDevice,
  assignDeviceToHospitalPatient,
  returnDeviceFromHospitalPatient,
  getHospitalAssignedDevices,
  getHubMacIdFromPatientID,
  getDeviceNotifications,
};
