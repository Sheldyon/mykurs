const { Client } = require('minio');
const crypto = require('crypto');
const { config } = require('../config');

const minio = new Client({
  endPoint: config.minio.endpoint,
  port: config.minio.port,
  useSSL: config.minio.useSSL,
  accessKey: config.minio.accessKey,
  secretKey: config.minio.secretKey
});

function makeObjectKey({ prefix, originalName }) {
  const safeName = String(originalName || 'file').replace(/[^\w.\-]+/g, '_').slice(-120);
  const id = crypto.randomUUID();
  return `${prefix}/${id}-${safeName}`;
}

async function putBuffer({ key, buffer, contentType }) {
  await minio.putObject(config.minio.bucket, key, buffer, buffer.length, {
    'Content-Type': contentType || 'application/octet-stream'
  });
}

async function statObject({ key }) {
  return await minio.statObject(config.minio.bucket, key);
}

async function getObjectStream({ key }) {
  return await minio.getObject(config.minio.bucket, key);
}

async function getPartialObjectStream({ key, offset, length }) {
  return await minio.getPartialObject(config.minio.bucket, key, offset, length);
}

function publicFileUrl(key) {
  // Nginx проксирует /files/ -> bucket в MinIO
  return `/files/${key}`;
}

module.exports = { minio, makeObjectKey, putBuffer, statObject, getObjectStream, getPartialObjectStream, publicFileUrl };

