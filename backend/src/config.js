const dotenv = require('dotenv');

dotenv.config();

function required(name) {
  const v = process.env[name];
  if (!v) throw new Error(`Missing env: ${name}`);
  return v;
}

const config = {
  nodeEnv: process.env.NODE_ENV ?? 'development',
  port: Number(process.env.PORT ?? 3000),
  publicWebOrigin: process.env.PUBLIC_WEB_ORIGIN ?? 'http://localhost:8080',

  databaseUrl: required('DATABASE_URL'),

  jwt: {
    accessSecret: required('JWT_ACCESS_SECRET'),
    refreshSecret: required('JWT_REFRESH_SECRET'),
    accessTtlMin: Number(process.env.JWT_ACCESS_TTL_MIN ?? 20),
    refreshTtlDays: Number(process.env.JWT_REFRESH_TTL_DAYS ?? 30)
  },

  minio: {
    endpoint: required('MINIO_ENDPOINT'),
    port: Number(process.env.MINIO_PORT ?? 9000),
    accessKey: required('MINIO_ACCESS_KEY'),
    secretKey: required('MINIO_SECRET_KEY'),
    bucket: required('MINIO_BUCKET'),
    useSSL: (process.env.MINIO_USE_SSL ?? 'false') === 'true'
  }
};

module.exports = { config };

