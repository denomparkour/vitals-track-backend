const pool = require("../db/connection");
const crypto = require("crypto");
const dotenv = require("dotenv");
dotenv.config();

const {
  S3Client,
  PutObjectCommand,
  GetObjectCommand,
} = require("@aws-sdk/client-s3");

const { getSignedUrl } = require("@aws-sdk/s3-request-presigner");
const { missingBody, serverError, unauthorized } = require("../utils/errors");
const { getTicketsByUserId } = require("../queries/ticketsQueries");

const s3Client = new S3Client({
  region: process.env.AWS_BUCKET_REGION,
  credentials: {
    accessKeyId: process.env.AWS_ACCESS_KEY,
    secretAccessKey: process.env.AWS_SECRET_KEY,
  },
});

const generateFileName = (bytes = 16) =>
  crypto.randomBytes(bytes).toString("hex");

const createNewTicket = async (req, res) => {
  try {
    const { issueType, subject, description } = req.body;
    const reqFile = req.file; // File attached via Multer
    const raisedBy = req.userID;

    if (!issueType || !subject || !description || !raisedBy) {
      return res.status(400).json({
        message: "Issue type, subject,raisedBy, and description are required.",
      });
    }

    let fileName = null;

    // Validate and upload the file if present
    if (reqFile) {
      const allowedMimeTypes = [
        "image/png",
        "image/jpeg",
        "application/pdf",
        "video/mp4",
        "video/avi",
        "video/mov",
        "video/mkv",
      ];

      if (!allowedMimeTypes.includes(reqFile.mimetype)) {
        return res.status(400).json({
          message:
            "Only PNG, JPEG, PDF, and video files (MP4, AVI, MOV, MKV) are allowed.",
        });
      }

      fileName = generateFileName();
      const uploadParams = {
        Bucket: process.env.AWS_BUCKET_NAME,
        Body: reqFile.buffer,
        Key: fileName,
        ContentType: reqFile.mimetype,
      };

      await s3Client.send(new PutObjectCommand(uploadParams));
    }

    const ticketData = {
      raisedBy,
      issueType,
      subject,
      description,
      priority: 3, // Default to Low priority
      status: 1, // Default to Open status
      assignedID: null,
      addedOn: new Date(),
      dueDate: null,
      closeDate: null,
      attachmentFile: fileName || null,
    };

    const [ticketResult] = await pool.query(
      "INSERT INTO tickets SET ?",
      ticketData
    );

    return res.status(201).json({
      message: "Ticket created successfully",
      ticketId: ticketResult.insertId,
    });
  } catch (error) {
    console.error("Error creating ticket:", error);
    return res
      .status(500)
      .json({ message: "Internal server error", error: error.message });
  }
};

const getTicketsById = async (req, res) => {
  try {
    const userID = req.userID;

    // Query to get tickets data by userID
    const [rows] = await pool.query(getTicketsByUserId, [userID]);

    if (rows.length > 0) {
      // Update each ticket with the signed URL if the attachmentFile exists
      for (let ticket of rows) {
        // Declared ticket with let
        if (ticket.attachmentFile) {
          try {
            const attachmentFileURL = await getSignedUrl(
              s3Client,
              new GetObjectCommand({
                Bucket: process.env.AWS_BUCKET_NAME,
                Key: ticket.attachmentFile,
              })
            );
            ticket.attachmentFile = attachmentFileURL; // Update the ticket
          } catch (err) {
            console.error(
              `Error generating signed URL for ticket ID ${ticket.id}:`,
              err
            );
            ticket.attachmentFile = null; // Fallback if URL generation fails
          }
        } else {
          ticket.attachmentFile = null; // Ensure a consistent field even if there's no file
        }
      }

      // Group tickets into open and closed/pending categories
      const closedTickets = rows.filter(
        (ticket) => ticket.statusGroup === "Closed"
      );
      const openOrPendingTickets = rows.filter(
        (ticket) => ticket.statusGroup === "OpenOrPending"
      );

      // Respond with the processed ticket data
      return res
        .status(200)
        .json({ message: "success", closedTickets, openOrPendingTickets });
    } else {
      // Respond with an empty array if no tickets are found
      return res.status(200).json({ message: "success" });
    }
  } catch (error) {
    console.error("Error in getTicketsById:", error);
    // Handle errors during request processing
    return res.status(500).json({ message: "error", error: error.message });
  }
};

module.exports = {
  createNewTicket,
  getTicketsById,
};
