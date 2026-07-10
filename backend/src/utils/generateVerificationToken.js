const crypto = require('crypto');

/**
 * Generates a raw token (to embed in an emailed link) plus its SHA-256 hash
 * (the only thing ever persisted to the DB). Never store the raw token.
 * @returns {{ rawToken: string, tokenHash: string }}
 */
const generateVerificationToken = () => {
  const rawToken = crypto.randomBytes(32).toString('hex');
  const tokenHash = crypto.createHash('sha256').update(rawToken).digest('hex');
  return { rawToken, tokenHash };
};

/**
 * The first origin from a comma-separated CLIENT_URL list, mirroring the
 * parsing pattern used for CORS in app.js.
 * @returns {string}
 */
const getClientOrigin = () => {
  const origins = (process.env.CLIENT_URL || '')
    .split(',')
    .map((origin) => origin.trim())
    .filter(Boolean);
  return origins[0] || '';
};

module.exports = { generateVerificationToken, getClientOrigin };
