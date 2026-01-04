const vitalAlertsType = {
  TemperatureAlert: 1,
  MedicineAlert: 2,
};

const ROLES_LIST = {
  sAdmin: 10007,
  admin: 9999,
  management: 3001,
  reception: 6001,
  hod: 4000,
  doctor: 4001,
  headNurse: 2002,
  nurse: 2003,
  staff: 1003,
  customerCare: 8888,
};

const SCOPE_LIST = {
  inpatient: 5001,
  outpatient: 5002,
  emergency_green_zone: 5003,
  emergency_yellow_zone: 5004,
  emergency_red_zone: 5005,
  triage: 5006,
  surgeon: 5007,
  anesthetist: 5008,
  pathology: 5009,
  radiology: 5010,
  pharmacy: 5011,
  reception: 5012,
};

function extractVitalDataFromBle(dataSet) {
  try {
    let binaryData = "";
    // Step 3: Convert hex string to binary string
    for (let char of dataSet) {
      binaryData += parseInt(char, 16).toString(2).padStart(4, "0");
    }
    
    console.log("binaryData", binaryData);

    // Step 4: Total known field lengths in bits
    const fieldLengths = {
      battery: 7,
      temp: 8,
      // pi: 5,
      hrv: 8,
      rr: 6,
      spo2: 6,
      hr: 9,
      min: 6,
      hour: 5,
      day: 5,
      month: 4,
      year: 7,
    };

    const totalFieldBits = Object.values(fieldLengths).reduce(
      (a, b) => a + b,
      0
    );
    const totalBits = binaryData.length;

    const patientIDBits = totalBits - totalFieldBits;
    let cursor = totalBits;

    const extract = (bits) => {
      cursor -= bits;
      return binaryData.slice(cursor, cursor + bits);
    };

    // Extract fields in reverse order
    const battery = parseInt(extract(fieldLengths.battery), 2);
    const tempRaw = parseInt(extract(fieldLengths.temp), 2);
    // const pi = parseInt(extract(fieldLengths.pi), 2);
    const hrv = parseInt(extract(fieldLengths.hrv), 2);
    const rr = parseInt(extract(fieldLengths.rr), 2);
    const spo2 = parseInt(extract(fieldLengths.spo2), 2) + 50;
    const hr = parseInt(extract(fieldLengths.hr), 2);
    const min = parseInt(extract(fieldLengths.min), 2);
    const hour = parseInt(extract(fieldLengths.hour), 2);
    const day = parseInt(extract(fieldLengths.day), 2);
    const month = parseInt(extract(fieldLengths.month), 2);
    const year = parseInt(extract(fieldLengths.year), 2) + 2000;

    const patientIDBinary = extract(patientIDBits);
    const patientID = parseInt(patientIDBinary, 2).toString();

    const timestamp = `${year.toString().padStart(4, "0")}-${month
      .toString()
      .padStart(2, "0")}-${day.toString().padStart(2, "0")} ${hour
      .toString()
      .padStart(2, "0")}:${min.toString().padStart(2, "0")}:00`;

    return {
      patientID,
      readingID: Date.now(),
      spo2: spo2.toString(),
      temperature: ((tempRaw + 250) / 10).toFixed(1),
      respiratoryRate: rr.toString(),
      heartRate: hr.toString(),
      heartRateVariability: hrv.toString(),
      // pi: pi.toString(),
      batteryPercentage: battery.toString(),
      addedOn: timestamp,
      givenTime: timestamp,
    };
  } catch (error) {
    return { error: "Invalid or incomplete data", details: error.message };
  }
}
 
module.exports = {
  vitalAlertsType,
  ROLES_LIST,
  SCOPE_LIST,
  extractVitalDataFromBle,
};
