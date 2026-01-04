const checkPatientExists =
  "SELECT * FROM patients WHERE pName = ? AND phoneNumber = ?";
const addPatientQuery = `INSERT INTO patients (pName, dob, phoneNumber, gender, weight, height, age, addedOn, lastModified, addedBy,photo) 
VALUES (?, ?, ?, ?, ?, ?, ?, NOW(), NOW(), ?,?);
`;
const getAllpatientsByAddedBy =
  "SELECT * FROM patients WHERE addedBy = ?   AND ptype IS null AND  isDelete = 0  order by Id DESC";
const getAllpatientsByHospitalId =
  "SELECT * FROM patients WHERE hospitalID = ?  AND ptype IS null AND isDelete = 0 order by Id DESC";

const deletePatientPofile = "UPDATE patients set isDelete = 1 WHERE id = ?";

const getcurrentprofileQuery = "SELECT * FROM patients WHERE id = ? LIMIT 1";

const getheadnursepatientsquery = `
SELECT 
    p.pName, 
    p.phoneNumber,
    p.hospitalID,
    w.name AS wardName, 
    w.id AS wardID, 
    dept_timeline.name AS department
FROM 
    patients p
INNER JOIN (
    SELECT patientID, id, startTime, patientEndStatus, patientStartStatus, wardID, departmentID, followUp, followUpDate, zone
    FROM patientTimeLine
    WHERE departmentID = ?
    AND patientStartStatus IN (?)
    AND id = (
        SELECT id 
        FROM patientTimeLine pt2 
        WHERE pt2.patientID = patientTimeLine.patientID 
        AND pt2.departmentID = ?
        AND pt2.patientStartStatus IN (?)
        ORDER BY pt2.startTime DESC 
        LIMIT 1
    )
) pt ON p.id = pt.patientID
INNER JOIN 
    departments AS dept_timeline ON pt.departmentID = dept_timeline.id
INNER JOIN (
    SELECT patientTimeLineID, doctorID, hospitalID
    FROM patientDoctors
    WHERE active = true
    AND id = (
        SELECT id 
        FROM patientDoctors pd2 
        WHERE pd2.patientTimeLineID = patientDoctors.patientTimeLineID 
        AND pd2.active = true
        ORDER BY pd2.assignedDate DESC
        LIMIT 1
    )
) pd ON pd.patientTimeLineID = pt.id AND pd.hospitalID = p.hospitalID
INNER JOIN 
    users u ON pd.doctorID = u.id 
LEFT JOIN 
    wards w ON pt.wardID = w.id 
WHERE
    p.hospitalID = ?
`;

module.exports = {
  addPatientQuery,
  checkPatientExists,
  getAllpatientsByAddedBy,
  deletePatientPofile,
  getcurrentprofileQuery,
  getAllpatientsByHospitalId,
  getheadnursepatientsquery
};
