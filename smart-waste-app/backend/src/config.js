import 'dotenv/config';

const bool = (v, d) => (v === undefined || v === '' ? d : String(v).toLowerCase() === 'true');

export const config = {
  port: Number(process.env.PORT || 5000),
  jwtSecret: process.env.JWT_SECRET || 'dev-secret-change-me',
  clientOrigin: process.env.CLIENT_ORIGIN || 'http://localhost:5173',
  dbDriver: process.env.DB_DRIVER || 'json',
  dataFile: process.env.DATA_FILE || './data/db.json',
  firebaseServiceAccount: process.env.FIREBASE_SERVICE_ACCOUNT || './serviceAccountKey.json',
  mlUrl: process.env.ML_URL || 'http://localhost:8000',
  osrmUrl: (process.env.OSRM_URL || '').replace(/\/$/, ''),
  flagThreshold: Number(process.env.FLAG_THRESHOLD || 75),
  simAuto: bool(process.env.SIM_AUTO, true),
  simIntervalMs: Number(process.env.SIM_INTERVAL_MS || 15000),
};
