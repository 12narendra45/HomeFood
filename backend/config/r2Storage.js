/**
 * config/r2Storage.js
 * ----------------------------------------------------
 * Zero-dependency Cloudflare R2 uploader using AWS Signature Version 4
 * over Node's built-in crypto + fetch APIs.
 */

const crypto = require('crypto');

const PLACEHOLDER_RE = /^(your-|replace-|example|<)/i;

function readEnvValue(key) {
  const raw = (process.env[key] || '').trim();
  if (!raw || PLACEHOLDER_RE.test(raw)) return '';
  return raw;
}

function getR2Config() {
  return {
    accountId: readEnvValue('CLOUDFLARE_ACCOUNT_ID') || readEnvValue('R2_ACCOUNT_ID'),
    accessKeyId: readEnvValue('R2_ACCESS_KEY_ID'),
    secretAccessKey: readEnvValue('R2_SECRET_ACCESS_KEY'),
    bucketName: readEnvValue('R2_BUCKET_NAME'),
    publicBaseUrl: readEnvValue('R2_PUBLIC_BASE_URL'),
  };
}

/**
 * Inspects whether Cloudflare R2 is fully configured, partially configured, or unused.
 */
function getR2Status() {
  const cfg = getR2Config();
  const required = [
    { key: 'CLOUDFLARE_ACCOUNT_ID', val: cfg.accountId },
    { key: 'R2_ACCESS_KEY_ID', val: cfg.accessKeyId },
    { key: 'R2_SECRET_ACCESS_KEY', val: cfg.secretAccessKey },
    { key: 'R2_BUCKET_NAME', val: cfg.bucketName },
    { key: 'R2_PUBLIC_BASE_URL', val: cfg.publicBaseUrl },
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

function sha256Hex(data) {
  return crypto.createHash('sha256').update(data).digest('hex');
}

function hmacSha256(key, data) {
  return crypto.createHmac('sha256', key).update(data, 'utf8').digest();
}

function encodeRfc3986(segment) {
  return encodeURIComponent(segment).replace(
    /[!'()*]/g,
    (c) => `%${c.charCodeAt(0).toString(16).toUpperCase()}`
  );
}

function buildSigningKey(secretAccessKey, dateStamp, region, service) {
  const kDate = hmacSha256(`AWS4${secretAccessKey}`, dateStamp);
  const kRegion = hmacSha256(kDate, region);
  const kService = hmacSha256(kRegion, service);
  return hmacSha256(kService, 'aws4_request');
}

/**
 * Uploads an image Buffer to Cloudflare R2 and returns its public URL.
 */
async function uploadBufferToR2({ objectPath, buffer, contentType }) {
  const { configured, missingKeys, config } = getR2Status();
  if (!configured) {
    throw new Error(`Cloudflare R2 is not fully configured. Missing: ${missingKeys.join(', ')}`);
  }

  const { accountId, accessKeyId, secretAccessKey, bucketName, publicBaseUrl } = config;
  const host = `${accountId}.r2.cloudflarestorage.com`;
  const region = 'auto';
  const service = 's3';

  const now = new Date();
  const amzDate = now.toISOString().replace(/[:-]|\.\d{3}/g, '');
  const dateStamp = amzDate.slice(0, 8);

  const cleanKey = objectPath
    .split('/')
    .filter(Boolean)
    .map(encodeRfc3986)
    .join('/');

  const canonicalUri = `/${encodeRfc3986(bucketName)}/${cleanKey}`;
  const payloadHash = sha256Hex(buffer);
  const cacheControl = 'public, max-age=31536000, immutable';

  const canonicalHeaders =
    `cache-control:${cacheControl}\n` +
    `content-type:${contentType}\n` +
    `host:${host}\n` +
    `x-amz-content-sha256:${payloadHash}\n` +
    `x-amz-date:${amzDate}\n`;

  const signedHeaders = 'cache-control;content-type;host;x-amz-content-sha256;x-amz-date';
  const canonicalRequest = [
    'PUT',
    canonicalUri,
    '',
    canonicalHeaders,
    signedHeaders,
    payloadHash,
  ].join('\n');

  const credentialScope = `${dateStamp}/${region}/${service}/aws4_request`;
  const stringToSign = [
    'AWS4-HMAC-SHA256',
    amzDate,
    credentialScope,
    sha256Hex(canonicalRequest),
  ].join('\n');

  const signingKey = buildSigningKey(secretAccessKey, dateStamp, region, service);
  const signature = crypto
    .createHmac('sha256', signingKey)
    .update(stringToSign, 'utf8')
    .digest('hex');

  const authorization =
    `AWS4-HMAC-SHA256 Credential=${accessKeyId}/${credentialScope}, ` +
    `SignedHeaders=${signedHeaders}, Signature=${signature}`;

  const endpointUrl = `https://${host}${canonicalUri}`;
  const response = await fetch(endpointUrl, {
    method: 'PUT',
    headers: {
      'Cache-Control': cacheControl,
      'Content-Type': contentType,
      'x-amz-content-sha256': payloadHash,
      'x-amz-date': amzDate,
      Authorization: authorization,
    },
    body: buffer,
  });

  if (!response.ok) {
    const errText = await response.text();
    const msgMatch = errText.match(/<Message>(.*?)<\/Message>/i);
    const reason = msgMatch ? msgMatch[1] : errText.slice(0, 180) || response.statusText;
    throw new Error(`Cloudflare R2 upload failed (${response.status}): ${reason}`);
  }

  const normalizedBase = (/^https?:\/\//i.test(publicBaseUrl)
    ? publicBaseUrl
    : `https://${publicBaseUrl}`
  ).replace(/\/+$/, '');

  return {
    publicUrl: `${normalizedBase}/${cleanKey}`,
    bucket: bucketName,
    path: cleanKey,
  };
}

module.exports = {
  getR2Status,
  uploadBufferToR2,
};

