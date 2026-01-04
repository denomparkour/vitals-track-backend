const express = require('express');
const app = express();
const port = process.env.PORT || 3000;
const cors = require('cors');
const morgan = require('morgan');
const bodyParser = require('body-parser');




const USER_ROUTE = require('./v1/routes/userRoutes');
const DEVICE_ROUTE = require("./v1/routes/deviceRoute");
const PATIENT_ROUTE = require("./v1/routes/patientsRoute");
const VITALS_ROUTE = require("./v1/routes/vitalsRoute");
const TICKET_ROUTE = require("./v1/routes/ticketsRoute");

// PATHS 
const API_PATH = "/api/v1";

const USER_PATH = API_PATH + "/user";
const DEVICE_PATH = API_PATH + "/device";
const PATIENTS_PATH = API_PATH + "/patient";
const VITALS_PATH = API_PATH + "/vital";
const TICKET_PATH = API_PATH + "/tickets";

//local purpose
app.use(cors());

app.use(cors({
  origin: ['https://your-frontend-domain.com'],
  methods: ['GET', 'POST', 'PUT', 'DELETE'],
}));

app.use(morgan('dev'));
app.use(express.json());
app.use(bodyParser.json());
//routes
app.use(USER_PATH, USER_ROUTE);
app.use(DEVICE_PATH, DEVICE_ROUTE);
app.use(PATIENTS_PATH, PATIENT_ROUTE);
app.use(VITALS_PATH, VITALS_ROUTE);
app.use(TICKET_PATH, TICKET_ROUTE);








//server running
app.listen(port, () => {
  console.log(`Server is running at http://localhost:${port}`);
});
