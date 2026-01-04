const express = require("express");
const multer = require("multer");
const storage = multer.memoryStorage();
const upload = multer({ storage: storage });

const verifyJWT = require("../middleware/verifyAccess");
const {
  createNewTicket,
  getTicketsById,
} = require("../controllers/ticketsControllers");

const router = express.Router();
//create new ticket
router.post(
  "/createnewTicket",
  verifyJWT,
  upload.single("attachmentFile"),
  createNewTicket
);
//get tickets raised by
router.get("/getticketsbyid", verifyJWT, getTicketsById);

module.exports = router;
