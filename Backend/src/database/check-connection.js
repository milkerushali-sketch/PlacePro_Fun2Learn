import { checkDatabaseConnection, closeDatabaseConnection } from "./client.js";

const result = await checkDatabaseConnection();

if (!result.configured) {
  console.log("Database connection check blocked: DATABASE_URL is not configured.");
  process.exitCode = 2;
} else if (!result.reachable) {
  console.log("Database connection check failed: PostgreSQL is configured but not reachable.");
  process.exitCode = 1;
} else {
  console.log("Database connection verified.");
}

await closeDatabaseConnection();
