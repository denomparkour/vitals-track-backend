const express = require("express");
const multer = require("multer");
const storage = multer.memoryStorage();
const upload = multer({ storage: storage });

const router = express.Router();
const {
  register,
  login,
  getloginuserdata,
  editProfile,
  changePassword,
  sendotpforgotpassword,
  forgotPassword,
  validateAbhaId,
  patientSignup,
  getStatesData,
  getDistrictsData,
} = require("../controllers/userController");
const verifySelf = require("../middleware/verifySelf");
const verifyJWT = require("../middleware/verifyAccess");

// register normal users
router.route("/register").post(register);

//login user
router.route("/login").post(login);

// getting already login user data
router.route("/getloginuserdata").get(verifyJWT, getloginuserdata);

router.route("/changepassword/:id").post(verifyJWT, verifySelf, changePassword);

router.route("/sendotpforgotpassword").post(sendotpforgotpassword);

router.route("/forgotpassword").post(forgotPassword); 

router.route("/validateAbhaId").post(validateAbhaId); 

router.route("/patientSignup").post(patientSignup);

router.route("/states").get( getStatesData);
router.route("/districts").get( getDistrictsData);

module.exports = router;
