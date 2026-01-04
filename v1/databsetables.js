const users = `CREATE TABLE users (
    id INT PRIMARY KEY AUTO_INCREMENT,
    name VARCHAR(255),
    email VARCHAR(255),
    password VARCHAR(255),
    createdOn TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
    lastUpdated TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
    active tinyint DEFAULT 1,
    token VARCHAR(500),
    role VARCHAR(50),
);`;

const hubs = `CREATE TABLE hubs (
    id INT PRIMARY KEY AUTO_INCREMENT,
    hubMacId VARCHAR(20),
    hubcode VARCHAR(10) NOT NULL,
    addedOn TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
    userId INT,
    active tinyint default 1,
    FOREIGN KEY (userId) REFERENCES users(id)
)`;

const devices = `CREATE TABLE devices (
    id INT PRIMARY KEY AUTO_INCREMENT,
    hubID INT,
     FOREIGN KEY (hubID) REFERENCES hubs(id),
    macId VARCHAR(20),
    code VARCHAR(10) NOT NULL,
    addedOn TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
    invoiceNumber VARCHAR(255), 
    purchaseDate DATE,
    userId INT,
    active tinyint default 1,
    FOREIGN KEY (userId) REFERENCES users(id)
)`;

const patients = `CREATE TABLE patients(
        id INT AUTO_INCREMENT PRIMARY KEY,
        pName VARCHAR(50),
        dob DATE,
        phoneNumber VARCHAR(20),
        gender VARCHAR(10),
        photo VARCHAR(255),
        weight FLOAT,
        height FLOAT,
        age VARCHAR(5),
        hospitalID int,
        hospitalUserId int,
        isDelete tinyint default 0,
        addedOn TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
        lastModified TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
        addedBy Int,
        FOREIGN KEY (addedBy) REFERENCES users(id)
    )`;
const readings = `CREATE table readings(
        id INT AUTO_INCREMENT PRIMARY KEY,
        patientID INT,
        FOREIGN KEY (patientID) REFERENCES patients(id),
        rawReadings varchar(500),
        addedOn TIMESTAMP DEFAULT CURRENT_TIMESTAMP
    )`;

const vitals = `CREATE TABLE vitals(
        id INT AUTO_INCREMENT PRIMARY KEY,
        patientID INT,
        FOREIGN KEY (patientID) REFERENCES patients(id),
        readingID INT,
        FOREIGN KEY (readingID) REFERENCES readings(id),
        spo2 VARCHAR(10),
        temperature VARCHAR(10),
        respiratoryRate VARCHAR(10),
        heartRate VARCHAR(10),
        heartRateVariability VARCHAR(10),
        batteryPercentage VARCHAR(10),
        givenTime VARCHAR(255),
        hubSentTime VARCHAR(255),
        pi VARCHAR(10),
         hubID INT,
         FOREIGN KEY (hubID) REFERENCES hubs(id),
         deviceID INT,
         FOREIGN KEY (deviceID) REFERENCES devices(id),
        addedOn TIMESTAMP DEFAULT CURRENT_TIMESTAMP
    )`;

const vitalAlerts = `CREATE TABLE vitalsAlerts(
        id INT AUTO_INCREMENT PRIMARY KEY,
        patientID INT,
        FOREIGN KEY (patientID) REFERENCES patients(id),
        vitalsID INT,
        FOREIGN KEY (vitalsID) REFERENCES vitals(id),
        value varchar(10),
        message varchar(100),
        seen tinyint default 0,
        addedOn TIMESTAMP DEFAULT CURRENT_TIMESTAMP
    )`;

const tickets = `
CREATE TABLE tickets (
    id INT AUTO_INCREMENT PRIMARY KEY,
    raisedBy INT DEFAULT NULL,
    priority TINYINT DEFAULT 0,
    status TINYINT DEFAULT 0,
    issueType VARCHAR(100) DEFAULT NULL,
    assignedID INT DEFAULT NULL,
    subject TEXT NOT NULL,
    addedOn TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    dueDate TIMESTAMP NULL,
    closeDate TIMESTAMP NULL,
    description TEXT NOT NULL,
    attachmentFile TEXT NULL,
    -- Foreign keys
    CONSTRAINT fk_raisedBy FOREIGN KEY (raisedBy) REFERENCES users(id) ON DELETE SET NULL,
    CONSTRAINT fk_assignedID FOREIGN KEY (assignedID) REFERENCES users(id) ON DELETE SET NULL
);`;


const deviceNotifications = `
CREATE TABLE deviceNotifications (
    id INT AUTO_INCREMENT PRIMARY KEY,
    deviceCode VARCHAR(10) NOT NULL,
    patientId INT NOT NULL,
    removedBy INT,
    addedOn TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    hospitalId INT,
    deviceId INT NOT NULL,
    hubId INT,
    FOREIGN KEY (patientId) REFERENCES patients(id) ON DELETE SET NULL,
    FOREIGN KEY (deviceId) REFERENCES devices(id) ON DELETE SET NULL,
    FOREIGN KEY (hubId) REFERENCES hubs(id) ON DELETE SET NULL
);`
module.exports = {
  users,
  hubs,
  devices,
  patients,
  readings,
  vitals,
  vitalAlerts,
  tickets,
  deviceNotifications
};
