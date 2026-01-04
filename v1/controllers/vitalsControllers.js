const pool = require("../db/connection");
const hospitalPool = require("../db/hospitalConnection");

const dotenv = require("dotenv");
const patientUtils = require("../utils/patientUtils");

dotenv.config();

const dayjs = require("dayjs"); // Install with `npm install dayjs`
const utc = require("dayjs/plugin/utc");
const timezone = require("dayjs/plugin/timezone");
const {
  getVitalsbyPatientIdQuery,
  getVitalAlertsbyPatientIdQuery,
  getLatestVitalsbyPatientIdQuery,
  getVitalsByPatientIdAndDateQuery,
  updatevitalAlertseen,
  getVitalsByPatientIdAndDateRangeQuery,
  getLatestAlertsForHospitalPatientsQuery,
} = require("../queries/vitalsQuery");

dayjs.extend(utc);

// Add all the alert functions here (temperatureCheck, pulseCheck, etc.)
function temperatureCheck(temperature) {
  if (temperature > 39) {
    return { message: "High Fever", priority: "High" };
  } else if (temperature < 35) {
    return { message: "Low Fever", priority: "High" };
  } else if (temperature >= 38 && temperature <= 39) {
    return { message: "Moderate Fever", priority: "Medium" };
  } else if (temperature >= 37.2 && temperature <= 38) {
    return { message: "Low Fever", priority: "Low" };
  }
}

function pulsetempcomboCheck(pulse, temperature) {
  if (pulse < 40 && temperature < 35) {
    return { message: "Pulse with Temperature High", priority: "High" };
  } else if (
    pulse >= 101 &&
    pulse <= 130 &&
    temperature >= 38 &&
    temperature <= 39
  ) {
    return { message: "Pulse with Temperature Medium", priority: "Medium" };
  }
}
function pulseCheck(pulse) {
  if (pulse > 130) {
    return { message: "Pulse Rate High", priority: "High" };
  } else if (pulse < 40) {
    return { message: "Pulse Rate Low", priority: "High" };
  } else if ((pulse >= 101 && pulse <= 130) || (pulse >= 40 && pulse <= 60)) {
    return { message: "Pulse Rate Medium", priority: "Medium" };
  } else if (pulse >= 90 && pulse <= 100) {
    return { message: "Pulse Rate Low", priority: "Low" };
  }
}

function oxygenandPluseCheck(oxygen, pulse) {
  if (oxygen < 90 && pulse > 130) {
    return { message: "Oxygen with Pulse High", priority: "High" };
  }
}

function oxygenandrespiratoryRateCheck(oxygen, respiratoryRate) {
  if (
    oxygen >= 91 &&
    oxygen <= 94 &&
    respiratoryRate >= 21 &&
    respiratoryRate <= 30
  ) {
    return {
      message: "Oxygen with Respiratory Rate Medium",
      priority: "Medium",
    };
  }
}

function oxygenCheck(oxygen) {
  if (oxygen < 85) {
    return { message: "Oxygen Low", priority: "High" };
  } else if (oxygen >= 85 && oxygen <= 90) {
    return { message: "Oxygen Medium", priority: "Medium" };
  } else if (oxygen >= 91 && oxygen <= 94) {
    return { message: "Oxygen Low", priority: "Low" };
  }
}

function respiratorytempcomboCheck(respiratoryRate, temperature) {
  if (respiratoryRate > 30 && temperature > 39) {
    return {
      message: "Respiratory Rate with Temperature High",
      priority: "High",
    };
  }
}

function respiratoryoxygencomboCheck(respiratoryRate, oxygen) {
  if (
    respiratoryRate >= 10 &&
    respiratoryRate <= 12 &&
    oxygen >= 85 &&
    oxygen <= 90
  ) {
    return {
      message: "Respiratory Rate with Oxygen Medium",
      priority: "Medium",
    };
  }
}
function respiratoryAlertUpdate(respiratoryRate) {
  if (respiratoryRate > 30) {
    return { message: "Respiratory Rate High", priority: "High" };
  } else if (respiratoryRate < 10) {
    return { message: "Respiratory Rate Low", priority: "High" };
  } else if (
    (respiratoryRate >= 21 && respiratoryRate <= 30) ||
    (respiratoryRate >= 10 && respiratoryRate <= 12)
  ) {
    return { message: "Respiratory Rate Medium", priority: "Medium" };
  } else if (respiratoryRate >= 16 && respiratoryRate <= 20) {
    return { message: "Respiratory Rate Low", priority: "Low" };
  }
}

function hrvCheckAlert(hrv, age) {
  console.log("age", age);
  let message = "";
  let priority = "";

  if (age <= 1) {
    // Infant
    if (hrv < 40) {
      message = "HRV Low for Infant";
      priority = "High";
    } else if (hrv > 100) {
      message = "HRV High for Infant";
      priority = "Medium";
    }
  } else if (age <= 12) {
    // Child (1-12 years)
    if (hrv < 40) {
      message = "HRV Low for Child";
      priority = "High";
    } else if (hrv > 130) {
      message = "HRV High for Child";
      priority = "Medium";
    }
  } else if (age <= 18) {
    // Adolescent
    if (hrv < 30) {
      message = "HRV Low for Adolescent";
      priority = "High";
    } else if (hrv > 110) {
      message = "HRV High for Adolescent";
      priority = "Medium";
    }
  } else {
    // Adult
    if (hrv < 20) {
      message = "HRV Low for Adult";
      priority = "High";
    } else if (hrv > 90) {
      message = "HRV High for Adult";
      priority = "Medium";
    }
  }

  if (!message) {
    message = "HRV Normal";
    priority = "Low";
  }

  return { message, priority };
}

async function addVitalsForHospitalDashboard(
  timeLineID,
  data,
  age,
  ward,
  patientID,
  hospitalUserId
) {
  try {
    const queryInsertVitals = `INSERT INTO 
    vitals(userID,timeLineID,patientID,hrv,hrvTime,battery,pulse,pulseTime,temperature,temperatureTime,
        oxygen,oxygenTime,respiratoryRate,respiratoryRateTime,addedOn)
    VALUES(?,?,?,?,?,?,?,?,?,?,?,?,?,?,now())`;

    const result = await hospitalPool.query(queryInsertVitals, [
      hospitalUserId,
      timeLineID,
      patientID,
      data.hrv,
      data.vitalAddedOn,
      data.batteryPercentage,
      data.heartRate,
      data.vitalAddedOn,
      data.temperature,
      data.vitalAddedOn,
      data.spo2,
      data.vitalAddedOn,
      data.respiratoryRate,
      data.vitalAddedOn,
    ]);

    data.id = result[0].insertId;

    // before add alerts verify patient should not in opd
    const pId = patientID;
    const isOpdQuery = "SELECT ptype from patients where id=?";
    const [isOpdPatient] = await hospitalPool.query(isOpdQuery, [pId]);
    const checkPtype = isOpdPatient[0].ptype;

    // Array to collect all potential alerts
    if (checkPtype == 1) return result;

    const alerts = [];

    const istTime = new Date(data.vitalAddedOn);
    const isoUTC = istTime.toISOString();

    //hrv alert
    if (data?.hrv) {
      const hrvCheck = hrvCheckAlert(data.hrv, age);
      if (hrvCheck) {
        alerts.push({
          message: hrvCheck.message,
          priority: hrvCheck.priority,
          type: patientUtils.vitalAlertsType.TemperatureAlert,
          value: `${data.hrv} (ms)`,
          time: data.isoUTC,
        });
      }
    }

    // Temperature alert
    if (data?.temperature) {
      const tempCheck = temperatureCheck(data.temperature);
      if (tempCheck) {
        alerts.push({
          message: tempCheck.message,
          priority: tempCheck.priority,
          type: patientUtils.vitalAlertsType.TemperatureAlert,
          value: `${data.temperature} (°C)`,
          time: data.isoUTC,
        });
      }
    }

    // heartRate alert
    if (data?.heartRate) {
      let pulseAlert = null;
      let comboTemperature = true;
      if (data?.temperature) {
        const result = pulsetempcomboCheck(data.heartRate, data.temperature);
        if (result) {
          pulseAlert = result;
          comboTemperature = false;
        }
      }
      if (comboTemperature) {
        const result = pulseCheck(data.heartRate);
        if (result) {
          pulseAlert = result;
        }
      }

      if (pulseAlert) {
        alerts.push({
          message: pulseAlert.message,
          priority: pulseAlert.priority,
          type: patientUtils.vitalAlertsType.TemperatureAlert,
          value: `${data.heartRate} beats/min`,
          time: data.isoUTC,
        });
      }
    }

    // Respiratory Rate alert
    if (data?.respiratoryRate) {
      let respiratoryAlert = null;
      let comboTemp = true;
      let comboOxygen = true;
      if (data?.temperature) {
        const result = respiratorytempcomboCheck(
          data?.respiratoryRate,
          data?.temperature
        );
        if (result) {
          comboTemp = false;
          respiratoryAlert = result;
        }
      }
      if (data?.spo2) {
        const result = respiratoryoxygencomboCheck(
          data?.respiratoryRate,
          data?.spo2
        );
        if (result) {
          comboOxygen = false;
          respiratoryAlert = result;
        }
      }
      if (comboTemp && comboOxygen) {
        respiratoryAlert = respiratoryAlertUpdate(data?.respiratoryRate);
      }

      if (respiratoryAlert) {
        alerts.push({
          message: respiratoryAlert.message,
          priority: respiratoryAlert.priority,
          type: patientUtils.vitalAlertsType.TemperatureAlert,
          value: `${data.respiratoryRate} breaths/min`,
          time: data.isoUTC,
        });
      }
    }

    // Oxygen alert
    if (data?.spo2) {
      let oxygenAlert = null;
      let comboPulse = true;
      let comboRespiratoryRate = true;

      if (data?.heartRate) {
        const comboOxygenAndPulse = oxygenandPluseCheck(
          data.spo2,
          data.heartRate
        );

        if (comboOxygenAndPulse) {
          comboPulse = false;
          oxygenAlert = comboOxygenAndPulse;
        }
      }
      if (data?.respiratoryRate) {
        const comboOxygenAndRR = oxygenandrespiratoryRateCheck(
          data.spo2,
          data.respiratoryRate
        );

        if (comboOxygenAndRR) {
          oxygenAlert = comboOxygenAndRR;
          comboRespiratoryRate = false;
        }
      }
      if (comboPulse && comboRespiratoryRate) {
        oxygenAlert = oxygenCheck(data.spo2);
      }

      if (oxygenAlert) {
        alerts.push({
          message: oxygenAlert.message,
          priority: oxygenAlert.priority,
          type: patientUtils.vitalAlertsType.TemperatureAlert,
          value: `${data.spo2}%`,
          time: data.isoUTC,
        });
      }
    }

    // Function to combine messages and values
    function combineAlerts(alerts) {
      const combinedMessage = alerts
        .map((alert) => alert.message)
        .join(" And ");
      const combinedValue = alerts.map((alert) => alert.value).join(" And ");
      return { message: combinedMessage, value: combinedValue };
    }

    // Define priority levels
    const priorityOrder = ["High", "Medium", "Low"];

    // Function to get the most severe alerts
    function getMostSevereAlerts(alerts) {
      for (const priority of priorityOrder) {
        const filteredAlerts = alerts.filter(
          (alert) => alert.priority === priority
        );
        if (filteredAlerts.length > 0) {
          // Combine alerts if more than one found
          return filteredAlerts.length > 1
            ? combineAlerts(filteredAlerts)
            : filteredAlerts[0];
        }
      }
      // Return null if no alerts found
      return null;
    }

    // Determine the most severe alerts to add
    const mostSevereAlert = getMostSevereAlerts(alerts);
    // console.log("mostSevereAlert", mostSevereAlert);
    // Add the most severe alert to the database if it exists
    //this 3 rd param 1 temperature alerts
    if (mostSevereAlert) {
      const queryAddAlert = `INSERT INTO vitalAlerts (timeLineID,vitalID,alertType,alertMessage,alertValue,ward,priority,datetime) 
    VALUES (?,?,?,?,?,?,?,?)`;

      await hospitalPool.query(queryAddAlert, [
        timeLineID,
        data.id,
        patientUtils.vitalAlertsType.TemperatureAlert,
        mostSevereAlert.message,
        mostSevereAlert.value,
        ward,
        mostSevereAlert.priority ||
          priorityOrder.find((p) =>
            alerts.some((alert) => alert.priority === p)
          ), // Find the priority if combined
        mostSevereAlert.time || new Date().toISOString(), // Use the time from the first alert or current time if combined
      ]);
    }

    return result;
  } catch (err) {
    throw new Error(err.message);
  }
}

async function addVitalsIntoHospital(
  patientID,
  givenTime,
  spo2,
  heartRate,
  hrv,
  respiratoryRate,
  temperature,
  batteryPercentage,
  age
) {
  // ===========for hospital dashboard add vitals hospitalPool START===============

  //get current patientData from vitalz Databse
  const getcurrentPatientData = "select * from patients where id = ?";
  const [currentPatient] = await pool.query(getcurrentPatientData, [patientID]);

  // check patient Exist or not
  if (currentPatient?.length > 0) {
    const { phoneNumber, pName, hospitalUserId } = currentPatient[0];
    // && (currentPatient[0].ptype != 1 || currentPatient[0].ptype != 21 )
    if (hospitalUserId) {
      // homecarepatient not present in hospital db
      const getHospitalDashboardPatientId =
        "select * from patients where pName = ? AND phoneNumber = ?";
      const [hospitalresult] = await hospitalPool.query(
        getHospitalDashboardPatientId,
        [pName, phoneNumber]
      );
      const hospitalDashboardPatientId = hospitalresult[0].id;

      const getHospitalDashboardLatestTimeLine =
        "select * from patientTimeLine where patientID = ? order by id desc";
      const [hospitalresult2] = await hospitalPool.query(
        getHospitalDashboardLatestTimeLine,
        [hospitalDashboardPatientId]
      );
      console.log("hospitalresult2", hospitalresult2);

      const timeLineID = hospitalresult2[0].id;
      const ward = hospitalresult2[0].wardID;
      const vitalAddedOn = givenTime;

      const vitalsData = {
        spo2,
        hrv,
        heartRate,
        respiratoryRate,
        temperature,
        vitalAddedOn,
        batteryPercentage,
      };

      await addVitalsForHospitalDashboard(
        timeLineID,
        vitalsData,
        age,
        ward,
        hospitalDashboardPatientId,
        hospitalUserId
      );
    }
  }
}

const processVitals = async (req, res, isHub) => {
  try {
    let rawReadings;
    let formattedHubTime=null;
    let hubID=null;
    let deviceID=null;

    if (isHub === "true") {
      rawReadings = req.params.vitaldata.split(",");
      const unixTime = req.params.hubsentime;
      formattedHubTime = dayjs.unix(unixTime).format("YYYY-MM-DD HH:mm:ss");
      hubID = req.params.hubid;
    } else {
      rawReadings = req.body.rawReadings;
    }

    //ex: rawReadings= ["2F32AE92506B4E3C31F97", "2F32AE92506B4E3C31F98"]
    // console.log("rawReadings", rawReadings);

    if (!Array.isArray(rawReadings) || rawReadings.length === 0) {
      return res
        .status(400)
        .json({ error: "rawDataSets must be a non-empty array." });
    }

    for (let rawReading of rawReadings) {

      // Step 2: Extract vital data from BLE data
      const vital = patientUtils.extractVitalDataFromBle(rawReading);

      const {
        patientID,
        spo2,
        temperature,
        respiratoryRate,
        heartRate,
        heartRateVariability,
        batteryPercentage,
        addedOn,
        givenTime,
      } = vital;

      if (!givenTime) {
        console.error("Missing givenTime in reading:");
        continue;
      }

      // Fetch patient data (age and gender) from the patients table
      const [patientRows] = await pool.query(
        "SELECT age, dob, gender,assignedDevice FROM patients WHERE id = ?",
        [patientID]
      );
      if (!patientRows.length) {
        return res.status(404).json({ message: "Patient not found" });
      }

      let { age, dob,assignedDevice } = patientRows[0]; // We'll use age for alert customization
      
      deviceID = assignedDevice

      if (age) {
        age = age?.split(" ")[0];
      } else if (dob) {
        // for homecarepatient we dont have age
        // Calculate age from DOB
        const birthDate = new Date(dob);
        const today = new Date();
        const calculatedAge = today.getFullYear() - birthDate.getFullYear();
        const monthDiff = today.getMonth() - birthDate.getMonth();
        const dayDiff = today.getDate() - birthDate.getDate();

        // Adjust if birthday hasn't occurred yet this year
        if (monthDiff < 0 || (monthDiff === 0 && dayDiff < 0)) {
          age = calculatedAge - 1;
        } else {
          age = calculatedAge;
        }
      }

      // Insert raw reading into readings table
      const insertReadingQuery = `
        INSERT INTO readings (patientID, rawReadings, addedOn)
        VALUES (?, ?, NOW())
      `;
      const [readingResult] = await pool.query(insertReadingQuery, [
        patientID,
        JSON.stringify(rawReading),
      ]);
      const readingID = readingResult.insertId;
      console.log("step5", readingID);

    

      // Insert extracted values into vitals table with givenTime
      const insertVitalsQuery = `
        INSERT INTO vitals 
        (patientID, readingID, spo2, heartRate, heartRateVariability, respiratoryRate, temperature, batteryPercentage, addedOn, givenTime,hubSentTime,hubID,deviceID)
        VALUES (?, ?, ?, ?, ?, ?, ?,?, NOW(), ?,?,?,?)
      `;

      const [vitalsResult] = await pool.query(insertVitalsQuery, [
        patientID,
        readingID,
        spo2,
        heartRate,
        heartRateVariability,
        respiratoryRate,
        temperature,
        batteryPercentage,
        givenTime,
        formattedHubTime,
        hubID,
        deviceID
      ]);

      const vitalsID = vitalsResult.insertId;

      // ===========for hospital dashboard add vitals hospitalPool Start===============
      await addVitalsIntoHospital(
        patientID,
        givenTime,
        spo2,
        heartRate,
        heartRateVariability,
        respiratoryRate,
        temperature,
        batteryPercentage,
        age
      );
      // ===========for hospital dashboard add vitals hospitalPool END===============

      // add alerts

      // Check alerts using provided functions
      const alerts = [];

      // Temperature Alerts
      const tempAlert = temperatureCheck(temperature);
      if (tempAlert && tempAlert.message) {
        alerts.push({ value: `${temperature}°C`, ...tempAlert });
      }

      // Pulse (Heart Rate) Alerts
      const pulseAlert = pulseCheck(heartRate);
      if (pulseAlert && pulseAlert.message) {
        alerts.push({ value: `${heartRate} beats/min`, ...pulseAlert });
      }

      // HRV Alerts
      const hrvAlert = hrvCheckAlert(heartRateVariability, age);
      if (hrvAlert && hrvAlert.message !== "HRV Normal") {
        alerts.push({
          value: `${heartRateVariability || hrv} ms`,
          ...hrvAlert,
        });
      }

      // Oxygen Alerts
      const oxygenAlert = oxygenCheck(spo2);
      if (oxygenAlert && oxygenAlert.message) {
        alerts.push({ value: `${spo2}%`, ...oxygenAlert });
      }

      // Respiratory Rate Alerts
      const respAlert = respiratoryAlertUpdate(respiratoryRate);
      if (respAlert && respAlert.message) {
        alerts.push({ value: `${respiratoryRate} breaths/min`, ...respAlert });
      }

      // Combo Alerts
      const pulseTempCombo = pulsetempcomboCheck(heartRate, temperature);
      if (pulseTempCombo && pulseTempCombo.message) {
        alerts.push({
          value: `${heartRate} beats/min/${temperature}°C`,
          ...pulseTempCombo,
        });
      }

      const oxygenPulseCombo = oxygenandPluseCheck(spo2, heartRate);
      if (oxygenPulseCombo && oxygenPulseCombo.message) {
        alerts.push({
          value: `${spo2}%/${heartRate} bpm`,
          ...oxygenPulseCombo,
        });
      }

      const oxygenRespCombo = oxygenandrespiratoryRateCheck(
        spo2,
        respiratoryRate
      );

      if (oxygenRespCombo && oxygenRespCombo.message) {
        alerts.push({
          value: `${spo2}%/${respiratoryRate} breaths/min`,
          ...oxygenRespCombo,
        });
      }

      const respTempCombo = respiratorytempcomboCheck(
        respiratoryRate,
        temperature
      );

      if (respTempCombo && respTempCombo.message) {
        alerts.push({
          value: `${respiratoryRate} breaths/min/${temperature}°C`,
          ...respTempCombo,
        });
      }

      const respOxyCombo = respiratoryoxygencomboCheck(respiratoryRate, spo2);
      if (respOxyCombo && respOxyCombo.message) {
        alerts.push({
          value: `${respiratoryRate}breaths/min/${spo2}%`,
          ...respOxyCombo,
        });
      }

      // Battery Percentage Alert (simple check)
      if (batteryPercentage < 20) {
        alerts.push({
          value: batteryPercentage,
          message: "Low Battery - Device Needs Charging",
          priority: "Medium",
        });
      }

      // Function to combine messages and values
      function combineAlerts(alerts) {
        const combinedMessage = alerts
          .map((alert) => alert.message)
          .join(" And ");
        const combinedValue = alerts.map((alert) => alert.value).join(" And ");
        return { message: combinedMessage, value: combinedValue };
      }

      // Define priority levels
      const priorityOrder = ["High", "Medium", "Low"];

      // Function to get the most severe alerts
      function getMostSevereAlerts(alerts) {
        for (const priority of priorityOrder) {
          const filteredAlerts = alerts.filter(
            (alert) => alert.priority === priority
          );
          if (filteredAlerts.length > 0) {
            // Combine alerts if more than one found
            return filteredAlerts.length > 1
              ? combineAlerts(filteredAlerts)
              : filteredAlerts[0];
          }
        }
        // Return null if no alerts found
        return null;
      }

      // Determine the most severe alerts to add
      const mostSevereAlert = getMostSevereAlerts(alerts);
      console.log("mostSevereAlert", mostSevereAlert);

      const insertAlertQuery = `
      INSERT INTO vitalsAlerts (patientID, vitalsID, value, message, priority, addedOn)
      VALUES (?, ?, ?, ?, ?, NOW())
    `;
      if (mostSevereAlert) {
        await pool.query(insertAlertQuery, [
          patientID,
          vitalsID,
          mostSevereAlert.value,
          mostSevereAlert.message,
          mostSevereAlert.priority ||
            priorityOrder.find((p) =>
              alerts.some((alert) => alert.priority === p)
            ), // Find the priority if combined
        ]);
      }
    } //lool

    return res.status(201).json({ message: "Readings added successfully" });
  } catch (error) {
    console.error("Error in addVitals:", error);
    return res
      .status(500)
      .json({ message: "Internal server error", error: error.message });
  }
};

// Main handler that uses processVitals directly
const addVitals = async (req, res) => {
  try {
    // false default bcz from the hub is true
    await processVitals(req, res, "false");
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: "Error in addVitals" });
  }
};

const getvitalsByPatientId = async (req, res) => {
  try {
    const { patientId } = req.params;
    const timeDiff = parseInt(req.query.timeDiff) || 5; // default to 5 mins

    if (!patientId) {
      return res.status(400).json({ message: "Please provide patientId" });
    }

    if (!Number.isInteger(timeDiff) || timeDiff <= 0) {
      return res
        .status(400)
        .json({ message: "Invalid timeDiff. Must be a positive integer." });
    }

    const getVitalsbyPatientIdQuery = `
      SELECT * FROM vitals 
      WHERE patientID = ? 
      ORDER BY givenTime ASC`;
    const [vitals] = await pool.query(getVitalsbyPatientIdQuery, [patientId]);

    if (!vitals.length) {
      return res.status(200).json({ message: "success", data: [] });
    }

    // Extract dates in local timezone (assuming givenTime is in 'YYYY-MM-DD HH:mm:ss')
    const dates = vitals
      .map((v) => {
        const match = v.givenTime.match(/^(\d{4}-\d{2}-\d{2})/);
        if (!match) {
          console.warn(`Invalid givenTime format: ${v.givenTime}`);
          return null;
        }
        return match[1]; // Extract 'YYYY-MM-DD' directly from givenTime
      })
      .filter((date) => date !== null);
    const uniqueDates = [...new Set(dates)].sort();

    if (!uniqueDates.length) {
      console.error("No valid dates found in vitals records");
      return res.status(200).json({ message: "success", data: [] });
    }

    // Generate intervals for each date
    const intervalTimes = [];
    for (const date of uniqueDates) {
      let currentTime = new Date(`${date}T00:00:00`);
      const endOfDay = new Date(`${date}T23:59:59`);
      while (currentTime <= endOfDay) {
        intervalTimes.push(new Date(currentTime));
        currentTime.setMinutes(currentTime.getMinutes() + timeDiff);
      }
    }

    // Match vitals to interval buckets
    const result = [];
    let lastUsedRecord = null;

    for (const interval of intervalTimes) {
      const records = vitals.filter((v) => {
        const recordTime = new Date(v.givenTime);
        if (isNaN(recordTime)) {
          console.warn(
            `Skipping record with invalid givenTime: ${v.givenTime}`
          );
          return false;
        }
        const intervalTime = new Date(interval);
        const diff = Math.abs(intervalTime - recordTime) / (1000 * 60); // in minutes
        return recordTime <= intervalTime && diff <= timeDiff;
      });

      const record = records.slice(-1)[0];

      if (
        record &&
        (!lastUsedRecord || record.givenTime !== lastUsedRecord.givenTime)
      ) {
        result.push(record);
        lastUsedRecord = record;
      }
    }

    return res.status(200).json({ message: "success", data: result.reverse() });
  } catch (error) {
    console.error("Error fetching vitals by patient:", error);
    return res.status(500).json({ message: "Internal server error" });
  }
};

const getVitalsByPatientIdDate = async (req, res) => {
  try {
    const { patientId, date } = req.params;
    const timeDiff = parseInt(req.query.timeDiff) || 5; // default to 5 mins

    if (!patientId || !date) {
      return res
        .status(400)
        .json({ message: "Please provide both patientId and date" });
    }

    if (!Number.isInteger(timeDiff) || timeDiff <= 0) {
      return res
        .status(400)
        .json({ message: "Invalid timeDiff. Must be a positive integer." });
    }

    const getVitalsByPatientIdAndDateQuery = ` 
SELECT * FROM vitals 
  WHERE patientID = ? 
  AND DATE(givenTime) = ? 
  ORDER BY givenTime ASC`;
    const [vitals] = await pool.query(getVitalsByPatientIdAndDateQuery, [
      patientId,
      date,
    ]);

    // Calculate interval times for that day (e.g., 00:00 -> 23:59 every `timeDiff` mins)
    const intervalTimes = [];
    let currentTime = new Date(`${date}T00:00:00`);
    const endOfDay = new Date(`${date}T23:59:59`);

    while (currentTime <= endOfDay) {
      intervalTimes.push(new Date(currentTime));
      currentTime.setMinutes(currentTime.getMinutes() + timeDiff);
    }

    // Match vitals to interval buckets
    const result = [];
    let lastUsedRecord = null;

    for (const interval of intervalTimes) {
      const record = vitals
        .filter((v) => {
          const recordTime = new Date(v.givenTime);
          const intervalTime = new Date(interval);
          const diff = Math.abs(intervalTime - recordTime) / (1000 * 60); // in minutes
          return recordTime <= intervalTime && diff <= timeDiff;
        })
        .slice(-1)[0];

      if (
        record &&
        (!lastUsedRecord || record.givenTime !== lastUsedRecord.givenTime)
      ) {
        result.push(record);
        lastUsedRecord = record;
      }
    }
    return res.status(200).json({ message: "success", data: result.reverse() });
  } catch (error) {
    console.error("Error fetching vitals by date:", error);
    return res.status(500).json({ message: "Internal server error" });
  }
};

const getVitalsByPatientIdAndDate = async (req, res) => {
  try {
    const { patientId, startDate, endDate } = req.params;

    if (!patientId || !startDate || !endDate) {
      return res.status(400).json({
        message: "Please provide patientId, startDate, and endDate",
      });
    }

    const [rows] = await pool.query(getVitalsByPatientIdAndDateRangeQuery, [
      patientId,
      startDate,
      endDate,
    ]);

    if (!rows || rows.length === 0) {
      return res.status(200).json({ message: "success", data: [] });
    }

    // Group data by year
    const yearGroups = rows.reduce((acc, item) => {
      const year = new Date(item.givenTime).getFullYear();
      if (!acc[year]) acc[year] = [];
      acc[year].push(item);
      return acc;
    }, {});

    const years = Object.keys(yearGroups).sort();
    const numYears = years.length;
    const maxTotal = 30;
    const perYearLimit = Math.floor(maxTotal / numYears);
    let remaining = maxTotal;

    const result = [];

    // Step 1: Grab up to perYearLimit from each year
    for (const year of years) {
      const data = yearGroups[year].slice(0, perYearLimit).map((item) => ({
        patientID: item.patientID,
        spo2: item.spo2,
        temperature: item.temperature,
        respiratoryRate: item.respiratoryRate,
        heartRate: item.heartRate,
        heartRateVariability: item.heartRateVariability,
        batteryPercentage: item.batteryPercentage,
        givenTime: item.givenTime,
        year: parseInt(year),
      }));

      result.push(...data);
      remaining -= data.length;

      // Update yearGroup with leftover items (for spillover)
      yearGroups[year] = yearGroups[year].slice(data.length);
    }

    // Step 2: Use remaining slots from any year (spillover)
    if (remaining > 0) {
      for (const year of years) {
        if (remaining === 0) break;
        const extras = yearGroups[year].slice(0, remaining).map((item) => ({
          patientID: item.patientID,
          spo2: item.spo2,
          temperature: item.temperature,
          respiratoryRate: item.respiratoryRate,
          heartRate: item.heartRate,
          heartRateVariability: item.heartRateVariability,
          batteryPercentage: item.batteryPercentage,
          givenTime: item.givenTime,
          year: parseInt(year),
        }));
        result.push(...extras);
        remaining -= extras.length;
      }
    }

    // Sort result by year then by time
    result.sort((a, b) => {
      const ya = a.year;
      const yb = b.year;
      if (ya !== yb) return ya - yb;
      return new Date(a.givenTime) - new Date(b.givenTime);
    });

    return res.status(200).json({ message: "success", data: result });
  } catch (error) {
    console.error("Error fetching vitals:", error);
    return res.status(500).json({ message: "Internal server error" });
  }
};

const getLatestvitalsByPatientId = async (req, res) => {
  try {
    const patientId = req.params.patientId;
    if (!patientId)
      return res.status(400).json({ message: "Please provide patientId" });

    const [result] = await pool.query(getLatestVitalsbyPatientIdQuery, [
      patientId,
    ]);
    const data = result;

    return res.status(200).json({ message: "success", data });
  } catch (error) {}
};

const vitalAlertseen = async (req, res) => {
  try {
    const patientId = req.params.patientId;
    const alertid = req.params.alertid;
    if (!patientId)
      return res.status(400).json({ message: "Please provide patientId" });

    const [result] = await pool.query(updatevitalAlertseen, [
      patientId,
      alertid,
    ]);
    const data = result;

    return res.status(200).json({ message: "success", data });
  } catch (error) {}
};

const getvitalalertsByPatientId = async (req, res) => {
  try {
    const patientId = req.params.patientId;
    if (!patientId)
      return res.status(400).json({ message: "Please provide patientId" });

    const [result] = await pool.query(getVitalAlertsbyPatientIdQuery, [
      patientId,
    ]);
    const data = result;

    return res.status(200).json({ message: "success", data });
  } catch (error) {}
};

const getLatestAlertsForHospitalPatients = async (req, res) => {
  try {
    const hospitalId = req.params.hospitalId;
    if (!hospitalId) {
      return res.status(400).json({ message: "Please provide hospitalId" });
    }

    const [results] = await pool.query(
      getLatestAlertsForHospitalPatientsQuery,
      [hospitalId]
    );

    return res.status(200).json({
      message: "success",
      data: results,
      count: results.length,
    });
  } catch (error) {
    console.error("Error fetching latest alerts for hospital patients:", error);
    return res.status(500).json({ message: "Internal server error" });
  }
};

const getlatestTimeDifferenceData = async (req, res) => {
  try {
    // Get time difference (in minutes) and patientID from params/query
    const timeDiff = parseInt(req.query.timeDiff) || 20; // Default to 20 minutes
    const patientId = req.params.patientId;

    // Validate timeDiff
    if (!Number.isInteger(timeDiff) || timeDiff <= 0) {
      return res
        .status(400)
        .json({ error: "Invalid timeDiff. Must be a positive integer." });
    }

    // Validate patientId
    if (!patientId) {
      return res.status(400).json({ message: "Please provide patientId" });
    }

    // Get the earliest and latest givenTime for the patient
    const timeRangeQuery = `
      SELECT MIN(givenTime) as earliestTime, MAX(givenTime) as latestTime
      FROM vitals
      WHERE patientID = ?
    `;
    const [timeRange] = await pool.query(timeRangeQuery, [patientId]);
    const { earliestTime, latestTime } = timeRange[0];

    if (!latestTime) {
      return res
        .status(404)
        .json({ error: "No vitals data found for the patient" });
    }

    // Calculate interval times from earliest to latest
    const earliestDate = new Date(earliestTime);
    const latestDate = new Date(latestTime);
    const intervalTimes = [];
    let currentTime = new Date(earliestDate);
    currentTime.setMinutes(
      Math.floor(currentTime.getMinutes() / timeDiff) * timeDiff,
      0,
      0
    );

    while (currentTime <= latestDate) {
      intervalTimes.push(new Date(currentTime));
      currentTime.setMinutes(currentTime.getMinutes() + timeDiff);
    }

    // Fetch all vitals records for the patient, ordered by givenTime
    const vitalsQuery = `
     SELECT spo2, temperature, respiratoryRate, heartRate, heartRateVariability, batteryPercentage, givenTime
     FROM vitals
     WHERE patientID = ?
     ORDER BY givenTime ASC
   `;
    const [vitals] = await pool.query(vitalsQuery, [patientId]);

    if (vitals.length === 0) {
      return res
        .status(404)
        .json({ error: "No vitals data found for the patient" });
    }

    // Match records to the closest interval time (at or before)
    const result = [];
    let lastUsedRecord = null;
    for (const interval of intervalTimes) {
      const intervalTimeStr = interval
        .toISOString()
        .slice(0, 19)
        .replace("T", " ");
      // Find the most recent record where givenTime <= interval
      //  const record = vitals
      //    .filter(v => new Date(v.givenTime) <= interval)
      //    .slice(-1)[0]; // Get the last (most recent) record

      const record = vitals
        .filter((v) => {
          const recordTime = new Date(v.givenTime);
          const intervalTime = new Date(interval);
          const timeDifference =
            Math.abs(intervalTime - recordTime) / 1000 / 60; // in minutes
          return recordTime <= intervalTime && timeDifference <= timeDiff;
        })
        .slice(-1)[0];

      if (
        record &&
        (!lastUsedRecord || record.givenTime !== lastUsedRecord.givenTime)
      ) {
        result.push({
          spo2: record.spo2,
          temperature: record.temperature,
          respiratoryRate: record.respiratoryRate,
          heartRate: record.heartRate,
          heartRateVariability: record.heartRateVariability,
          batteryPercentage: record.batteryPercentage,
          givenTime: record.givenTime,
        });
        lastUsedRecord = record;
      }
    }

    // Return the matched records
    res.json(result);
  } catch (error) {
    console.error("Error fetching vitals:", error);
    return res.status(500).json({ message: "Internal server error" });
  }
};

const updatePatientSeenStatus = async (req, res) => {
  try {
    const patientId = req.params.patientId;
    // Validate patientId
    if (!patientId) {
      return res.status(400).json({ message: "Please provide patientId" });
    }

    const query = `UPDATE vitalsAlerts SET seen = 1 WHERE patientID = ?`;

    const [result] = await pool.execute(query, [patientId]);

    res.json({
      message: "Seen status updated successfully",
      affectedRows: result.affectedRows,
    });
  } catch (error) {
    console.error("Error fetching vitals:", error);
    return res.status(500).json({ message: "Internal server error" });
  }
};

const hubAddvitals = async (req, res) => {
  try {
    await processVitals(req, res, "true");
  } catch (error) {
    return res.status(500).json({ message: "Internal server error" });
  }
};

module.exports = {
  addVitals,
  getvitalsByPatientId,
  getLatestvitalsByPatientId,
  getvitalalertsByPatientId,
  getVitalsByPatientIdAndDate,
  vitalAlertseen,
  getVitalsByPatientIdDate,
  getLatestAlertsForHospitalPatients,
  getlatestTimeDifferenceData,
  updatePatientSeenStatus,
  hubAddvitals,
};
