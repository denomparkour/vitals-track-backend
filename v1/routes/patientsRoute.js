const express = require("express");
const router = express.Router();
const multer = require("multer");
const storage = multer.memoryStorage();
const upload = multer({ storage: storage });
const verifyJWT = require("../middleware/verifyAccess");
const verifySelf = require("../middleware/verifySelf");
const {
  registerIndividualDevice,
  getDeviceByUserId,
} = require("../controllers/deviceControllers");
const {
  addPatient,
  getpatients,
  editProfile,
  deletepatientprofile,
  getcurrentprofile,
} = require("../controllers/patientControllers");

//patients

router.route("/addpatient").post(upload.single("photo"), verifyJWT, addPatient);

router
  .route("/editpatientprofile/:id")
  .post(upload.single("photo"), verifyJWT, editProfile);

router
  .route("/deletepatientprofile/:id")
  .delete(verifyJWT, deletepatientprofile);

router.route("/getpatients/:role").get(verifyJWT, getpatients);

router.route("/getcurrentprofile/:id").get(verifyJWT, getcurrentprofile);

module.exports = router;
