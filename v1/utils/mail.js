const nodemailer = require("nodemailer");
const path = require("path");
const fs = require("fs");

//forgot password mail
let transporterForgotPassword = nodemailer.createTransport({
  service: "gmail",
  auth: {
    user: process.env.adminEmail,
    pass: process.env.password,
  },
});

const callingForgotPasswordMail = async ({ otp, userEmail }) => {
  // ========sending mail to withdraw request start=====
  console.log("object1", otp, userEmail);
  const htmlFilePath = path.join(
    __dirname,
    "../mailTemplates/forgotPassword.html"
  );
  console.log("object2", htmlFilePath);

  const htmlContent = fs.readFileSync(htmlFilePath, "utf-8");
  const modifiedHtmlContent = htmlContent
    .replace("[OTP]", otp)
    .replace("[email]", userEmail);

  // userEmail = "pavanreddyr42@gmail.com";

  await transporterForgotPassword.sendMail({
    from: "arjunreddysannala2023@gmail.com",
    to: userEmail, //actually send the user mail userEmail
    subject: "Forgot Password",
    html: modifiedHtmlContent,
  });
  console.log("object3", otp, userEmail);

  return;
  // ========sending mail to withdraw request end=====
};

module.exports = {
  callingForgotPasswordMail,
};
