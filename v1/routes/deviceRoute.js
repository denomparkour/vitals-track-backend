const express = require("express");
const router = express.Router();

const verifyJWT = require("../middleware/verifyAccess");
const verifySelf = require("../middleware/verifySelf");
const {
  registerIndividualDevice,
  getDeviceByUserId,
  addHub,
  getHubs,
  deletehub,
  deletedevice,
  getHubdevices,
  getPatientDevice,
  assignDeviceToHospitalPatient,
  returnDeviceFromHospitalPatient,
  getHospitalAssignedDevices,
  getHubMacIdFromPatientID,
  getDeviceNotifications,
} = require("../controllers/deviceControllers");

router.route("/hubs").post(verifyJWT, addHub).get(verifyJWT, getHubs);
router.route("/hubdevices/:hubid").get(verifyJWT, getHubdevices);
router.route("/deletehub/:rowid").delete(verifyJWT, deletehub);
router.route("/deletedevice/:rowid").delete(verifyJWT, deletedevice);
router.route("/patient").get(verifyJWT, getPatientDevice);
router
  .route("/assignDeviceToHospitalPatient/:deviceID/:patientID")
  .get(verifyJWT, assignDeviceToHospitalPatient);
router
  .route("/returnDeviceFromHospitalPatient/:deviceID/:patientID")
  .get(verifyJWT, returnDeviceFromHospitalPatient);
router
  .route("/hospitalAssignedDevices")
  .get(verifyJWT, getHospitalAssignedDevices);
router
  .route("/getHubMacIdFromPatientID/:patientID")
  .get(verifyJWT, getHubMacIdFromPatientID);
router.route("/getDeviceNotifications/").get(verifyJWT, getDeviceNotifications);

//add device by individual users
router
  .route("/devicesinfo")
  .post(verifyJWT, registerIndividualDevice)
  .get(verifyJWT, getDeviceByUserId);

module.exports = router;
