import { Pool } from 'pg';
import path from 'path';
import dotenv from 'dotenv';

// Load .env.local from project root (Next.js may run from different cwd)
dotenv.config({ path: path.resolve(process.cwd(), '.env.local') });

// We use a global variable to avoid creating a new pool on every hot-reload in development.
// This prevents exhausting the database connection limit.
declare global {
  // allow global `var` declarations
  // eslint-disable-next-line no-var
  var _pgPool: Pool | undefined;
}

let pool: Pool;

// In a development or preview environment, it's helpful to log a warning
// instead of throwing an error. The app will likely fail on the first DB query,
// but it will at least start, which can be less confusing.
const connectionString = process.env.POSTGRES_URL || process.env.DATABASE_URL;
if (!connectionString) {
  console.warn(
    'WARNING: Neither POSTGRES_URL nor DATABASE_URL is set.' +
    ' Please create a .env.local file with POSTGRES_URL or DATABASE_URL.'
  );
}

// The Pool constructor can handle an undefined connectionString. It will then
// default to other environment variables (PGHOST, PGUSER, etc.) or local defaults.
// If no connection can be made, errors will occur at query time.
const poolConfig = {
    connectionString,
    // Add any production-specific SSL configurations here if needed
    // ssl: {
    //   rejectUnauthorized: false,
    // },
};


if (process.env.NODE_ENV === 'production') {
  // In production, we want to create a new pool on every startup.
  pool = new Pool(poolConfig);
} else {
  // In development, use the global variable to preserve the pool across hot-reloads.
  if (!global._pgPool) {
    global._pgPool = new Pool(poolConfig);
  }
  pool = global._pgPool;
}

export default pool;
