
const nodemailer = require('nodemailer');

function hasSmtpConfig() {
  return Boolean(
    process.env.SMTP_HOST &&
    process.env.SMTP_PORT &&
    process.env.SMTP_USER &&
    process.env.SMTP_PASS &&
    process.env.SMTP_FROM_EMAIL
  );
}

function createTransporter() {
  if (!hasSmtpConfig()) {
    return null;
  }

  return nodemailer.createTransport({
    host: process.env.SMTP_HOST,
    port: Number(process.env.SMTP_PORT || 587),
    secure: String(process.env.SMTP_SECURE || 'false').toLowerCase() === 'true',
    auth: {
      user: process.env.SMTP_USER,
      pass: process.env.SMTP_PASS
    }
  });
}

async function sendMail({ to, subject, html, text }) {
  const transporter = createTransporter();

  if (!transporter) {
    const error = new Error('Configuração SMTP ausente. Defina SMTP_HOST, SMTP_PORT, SMTP_USER, SMTP_PASS e SMTP_FROM_EMAIL.');
    error.code = 'SMTP_NOT_CONFIGURED';
    throw error;
  }

  return transporter.sendMail({
    from: `"${process.env.SMTP_FROM_NAME || 'Biblioteca IPB GV'}" <${process.env.SMTP_FROM_EMAIL}>`,
    to,
    subject,
    text,
    html
  });
}

module.exports = {
  hasSmtpConfig,
  sendMail
};
