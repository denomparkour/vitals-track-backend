const express = require("express");
const router = express.Router();

const verifyJWT = require("../middleware/verifyAccess");
const verifySelf = require("../middleware/verifySelf");
const {
  addVitals,
  getvitalsByPatientId,
  getvitalalertsByPatientId,
  getLatestvitalsByPatientId,
  getVitalsByPatientIdAndDate,
  vitalAlertseen,
  getVitalsByPatientId,
  getVitalsByPatientIdDate,
  getLatestAlertsForHospitalPatients,
  getlatestTimeDifferenceData,
  updatePatientSeenStatus,
  getHomecarePatientVitalFunctions,
  hubAddvitals,
} = require("../controllers/vitalsControllers");

//vitals
router.route("/hubAddvitals/:hubsentime/:vitaldata/:hubid").post(hubAddvitals);

router.route("/addvitals").post(verifyJWT, addVitals);

router
  .route("/getvitalsByPatientId/:patientId")
  .get(verifyJWT, getvitalsByPatientId);

router
  .route("/getVitalsByPatientIdAndDate/:patientId/:date")
  .get(verifyJWT, getVitalsByPatientIdDate);

router
  .route("/getVitalsByPatientIdAndDateRange/:patientId/:startDate/:endDate")
  .get(verifyJWT, getVitalsByPatientIdAndDate);

router
  .route("/getLatestvitalsByPatientId/:patientId")
  .get(verifyJWT, getLatestvitalsByPatientId);

router
  .route("/vitalAlertseen/:patientId/:alertid")
  .get(verifyJWT, vitalAlertseen);

router
  .route("/getvitalalertsByPatientId/:patientId")
  .get(verifyJWT, getvitalalertsByPatientId);

router
  .route('/getVitalAlertsByHospitalId/:hospitalId')
  .get(verifyJWT,getLatestAlertsForHospitalPatients);

  
router
.route("/getlatestTimeDifferenceData/:patientId")
.get(verifyJWT, getlatestTimeDifferenceData);


router
.route("/updatePatientSeenStatus/:patientId")
.get(verifyJWT, updatePatientSeenStatus);


module.exports = router;
