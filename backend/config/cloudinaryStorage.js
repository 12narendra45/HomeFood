/**
 * config/cloudinaryStorage.js
 * ----------------------------------------------------
 * Zero-dependency Cloudinary Signed Image Uploader
 * using Node's built-in crypto + global fetch.
 */

const crypto = require('crypto');

const PLACEHOLDER_RE = /^(your-|replace-|example|<)/i;

function readEnvValue(key) {
  const raw = (process.env[key] || '').trim();
  if (!raw || PLACEHOLDER_RE.test(raw)) return '';
  return raw;
}

function getCloudinaryConfig() {
  return {
    cloudName: readEnvValue('CLOUDINARY_CLOUD_NAME'),
    apiKey: readEnvValue('CLOUDINARY_API_KEY'),
    apiSecret: readEnvValue('CLOUDINARY_API_SECRET'),
    folder: readEnvValue('CLOUDINARY_FOLDER') || 'homefood/dishes',
  };
}

/**
 * Checks whether Cloudinary credentials are configured, partially configured, or unset.
 */
function getCloudinaryStatus() {
  const cfg = getCloudinaryConfig();
  const required = [
    { key: 'CLOUDINARY_CLOUD_NAME', val: cfg.cloudName },
    { key: 'CLOUDINARY_API_KEY', val: cfg.apiKey },
    { key: 'CLOUDINARY_API_SECRET', val: cfg.apiSecret },
  ];

  const missingKeys = required.filter((entry) => !entry.val).map((entry) => entry.key);
  const anySet = missingKeys.length < required.length;

  return {
    configured: missingKeys.length === 0,
    partiallyConfigured: anySet && missingKeys.length > 0,
    missingKeys,
    config: cfg,
  };
}

/**
 * Signs parameters and uploads a base64 image dataUrl directly to Cloudinary.
 */
async function uploadDataUrlToCloudinary({ dataUrl, publicIdSlug }) {
  const { configured, missingKeys, config } = getCloudinaryStatus();
  if (!configured) {
    throw new Error(`Cloudinary is not fully configured. Missing: ${missingKeys.join(', ')}`);
  }

  const { cloudName, apiKey, apiSecret, folder } = config;
  const timestamp = String(Math.floor(Date.now() / 1000));
  const publicId = `${publicIdSlug}-${Date.now()}-${Math.floor(Math.random() * 1000)}`;

  // Cloudinary signature: alphabetical sorted params joined by &, appended with apiSecret, SHA-1 hex
  const stringToSign = `folder=${folder}&public_id=${publicId}&timestamp=${timestamp}${apiSecret}`;
  const signature = crypto.createHash('sha1').update(stringToSign, 'utf8').digest('hex');

  const body = new URLSearchParams({
    file: dataUrl,
    api_key: apiKey,
    timestamp,
    folder,
    public_id: publicId,
    signature,
  });

  const endpoint = `https://api.cloudinary.com/v1_1/${encodeURIComponent(cloudName)}/image/upload`;
  const response = await fetch(endpoint, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/x-www-form-urlencoded',
    },
    body: body.toString(),
  });

  const payload = await response.json().catch(() => ({}));
  if (!response.ok || !payload.secure_url) {
    const errMsg = payload?.error?.message || response.statusText || 'Unknown error';
    throw new Error(`Cloudinary upload failed (${response.status}): ${errMsg}`);
  }

  return {
    publicUrl: payload.secure_url,
    folder,
    publicId: payload.public_id,
  };
}

module.exports = {
  getCloudinaryStatus,
  uploadDataUrlToCloudinary,
};

