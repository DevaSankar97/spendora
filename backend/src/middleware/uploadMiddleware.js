const path = require('path');
const crypto = require('crypto');
const multer = require('multer');
const cloudinary = require('cloudinary').v2;

const UPLOAD_DIR = path.join(__dirname, '..', '..', 'uploads');

const MIME_EXT_MAP = {
  'image/jpeg': '.jpg',
  'image/png': '.png',
  'image/webp': '.webp',
};

// Cloudinary is only used when ALL three credentials are present. Otherwise
// we fall back to local disk storage exactly as before.
const isCloudinaryEnabled = Boolean(
  process.env.CLOUDINARY_CLOUD_NAME &&
    process.env.CLOUDINARY_API_KEY &&
    process.env.CLOUDINARY_API_SECRET
);

if (isCloudinaryEnabled) {
  cloudinary.config({
    cloud_name: process.env.CLOUDINARY_CLOUD_NAME,
    api_key: process.env.CLOUDINARY_API_KEY,
    api_secret: process.env.CLOUDINARY_API_SECRET,
  });
}

const diskStorage = multer.diskStorage({
  destination: (req, file, cb) => {
    cb(null, UPLOAD_DIR);
  },
  filename: (req, file, cb) => {
    // Never trust the original filename - derive a safe one from mimetype.
    const ext = MIME_EXT_MAP[file.mimetype] || '';
    const uniqueName = `${Date.now()}-${crypto.randomBytes(8).toString('hex')}${ext}`;
    cb(null, uniqueName);
  },
});

// When Cloudinary is enabled we need the raw buffer (to stream it up),
// rather than a file already written to disk.
const memoryStorage = multer.memoryStorage();

const fileFilter = (req, file, cb) => {
  if (Object.prototype.hasOwnProperty.call(MIME_EXT_MAP, file.mimetype)) {
    cb(null, true);
  } else {
    cb(new Error('Only image/jpeg, image/png, and image/webp files are allowed'));
  }
};

const upload = multer({
  storage: isCloudinaryEnabled ? memoryStorage : diskStorage,
  fileFilter,
  limits: { fileSize: 5 * 1024 * 1024 }, // 5MB
});

/**
 * Uploads a buffer to Cloudinary via upload_stream and resolves with the
 * secure_url of the uploaded asset.
 * @param {Buffer} buffer
 * @returns {Promise<string>}
 */
const uploadBufferToCloudinary = (buffer) =>
  new Promise((resolve, reject) => {
    const uploadStream = cloudinary.uploader.upload_stream(
      { folder: 'expense-tracker/receipts', resource_type: 'image' },
      (err, result) => {
        if (err) {
          reject(err);
          return;
        }
        resolve(result.secure_url);
      }
    );
    uploadStream.end(buffer);
  });

/**
 * Must run AFTER `upload` (multer) middleware has populated req.file.
 * Resolves the final receiptUrl for the uploaded file, whether that means
 * uploading the in-memory buffer to Cloudinary or building an absolute URL
 * for the file multer already wrote to local disk. Returns undefined when
 * no file was uploaded on this request.
 *
 * @param {import('express').Request} req
 * @returns {Promise<string|undefined>}
 */
const getReceiptUrl = async (req) => {
  if (!req.file) return undefined;

  if (isCloudinaryEnabled) {
    return uploadBufferToCloudinary(req.file.buffer);
  }

  // Local disk storage: build an absolute URL (usable directly as <img src>
  // from the frontend's origin) instead of a relative /uploads/... path.
  // Preference order: explicit BASE_URL/SERVER_URL env var, else derive from
  // the incoming request's protocol + host.
  const base = process.env.BASE_URL || process.env.SERVER_URL || `${req.protocol}://${req.get('host')}`;
  return `${base.replace(/\/+$/, '')}/uploads/${req.file.filename}`;
};

module.exports = { upload, isCloudinaryEnabled, getReceiptUrl };
