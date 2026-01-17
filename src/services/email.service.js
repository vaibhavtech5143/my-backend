const nodemailer = require("nodemailer");

const transporter = nodemailer.createTransport({
  host: process.env.SMTP_HOST,
  port: Number(process.env.SMTP_PORT) || 587,
  secure: process.env.SMTP_SECURE === "true",
  auth: process.env.SMTP_USER
    ? {
        user: process.env.SMTP_USER,
        pass: process.env.SMTP_PASS
      }
    : undefined
});

exports.sendConfirmationEmail = async (to, { clientId, option, signedDocUrl }) => {
  // For testing without real email credentials
  if (!process.env.FROM_EMAIL || process.env.FROM_EMAIL === "your_email@gmail.com" ||
      !process.env.SMTP_USER || process.env.SMTP_USER === "your_email@gmail.com") {
    console.log(`Mock email sent to ${to}: Policy ${option} confirmation - ${clientId}`);
    console.log(`Signed document: ${signedDocUrl}`);
    return;
  }

  const mail = {
    from: process.env.FROM_EMAIL,
    to,
    subject: `Policy ${option} confirmation - ${clientId}`,
    text: `Hi, your policy action (${option}) is complete. Client ID: ${clientId}. Signed document: ${signedDocUrl}`,
    html: `<p>Hi, your policy action (<strong>${option}</strong>) is complete.</p><p>Client ID: <strong>${clientId}</strong></p><p>Signed document: <a href="${signedDocUrl}">${signedDocUrl}</a></p>`
  };

  await transporter.sendMail(mail);
};
