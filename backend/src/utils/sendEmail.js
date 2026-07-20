const nodemailer = require('nodemailer');

let cachedTransporter = null;

const getTransporter = () => {
  if (cachedTransporter) return cachedTransporter;

  cachedTransporter = nodemailer.createTransport({
    host: process.env.SMTP_HOST,
    port: Number(process.env.SMTP_PORT) || 587,
    secure: Number(process.env.SMTP_PORT) === 465,
    auth: process.env.SMTP_USER
      ? {
          user: process.env.SMTP_USER,
          pass: process.env.SMTP_PASS,
        }
      : undefined,
  });

  return cachedTransporter;
};

/**
 * Sends an email via SMTP when configured, otherwise logs a clearly-labeled
 * block to the console (dev/test convenience) and resolves successfully.
 * Never throws for the "no SMTP configured" case.
 *
 * @param {Object} options
 * @param {string} options.to
 * @param {string} options.subject
 * @param {string} [options.text]
 * @param {string} [options.html]
 * @returns {Promise<void>}
 */
const sendEmail = async ({ to, subject, text, html }) => {
  if (!process.env.SMTP_HOST) {
    console.log(
      [
        '========== EMAIL (no SMTP_HOST configured - logging instead of sending) ==========',
        `To: ${to}`,
        `Subject: ${subject}`,
        text ? `Body:\n${text}` : '',
        html ? `HTML:\n${html}` : '',
        '===================================================================================',
      ]
        .filter(Boolean)
        .join('\n')
    );
    return;
  }

  const transporter = getTransporter();
  await transporter.sendMail({
    from: process.env.EMAIL_FROM || process.env.SMTP_USER,
    to,
    subject,
    text,
    html,
  });
};

module.exports = sendEmail;
