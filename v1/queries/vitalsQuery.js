const getVitalsbyPatientIdQuery =
  "SELECT * FROM vitals WHERE patientID = ? order by id desc";
const getLatestVitalsbyPatientIdQuery =
  "SELECT * FROM vitals WHERE patientID = ? order by id desc LIMIT 1";

const getVitalAlertsbyPatientIdQuery =
  "SELECT * FROM vitalsAlerts WHERE patientID = ? order by id desc";

const updatevitalAlertseen =
  "UPDATE vitalsAlerts SET seen = 1 where patientID = ? AND id = ?";

const getVitalsByPatientIdAndDateQuery = ` 
SELECT * FROM vitals 
  WHERE patientID = ? 
  AND DATE(givenTime) = ? 
  ORDER BY id DESC`;

const getVitalsByPatientIdAndDateRangeQuery = `
  SELECT * FROM vitals 
  WHERE patientID = ? 
  AND DATE(givenTime) BETWEEN ? AND ?
  ORDER BY givenTime ASC`;

const getLatestAlertsForHospitalPatientsQuery = `
      SELECT va.*, p.pName as patientName, p.gender as gender, p.age as age
      FROM vitalsAlerts va
      JOIN (
        SELECT patientID, MAX(id) as latestId
        FROM vitalsAlerts
        WHERE (patientID, vitalsAlerts.addedOn) IN (
          SELECT patientID, MAX(vitalsAlerts.addedOn)
          FROM vitalsAlerts
          JOIN patients p ON vitalsAlerts.patientID = p.id
          JOIN users u ON p.addedBy = u.id
          WHERE u.hospitalID = ? AND vitalsAlerts.seen = 0
          GROUP BY patientID
        )
        GROUP BY patientID
      ) latest ON va.id = latest.latestId
      JOIN patients p ON va.patientID = p.id
      ORDER BY va.addedOn DESC
    `;


  
module.exports = {
  getVitalsbyPatientIdQuery,
  getLatestVitalsbyPatientIdQuery,
  getVitalAlertsbyPatientIdQuery,
  getVitalsByPatientIdAndDateQuery,
  updatevitalAlertseen,
  getVitalsByPatientIdAndDateRangeQuery,
  getLatestAlertsForHospitalPatientsQuery,
};
