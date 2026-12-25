import { app } from "./app.js";
import { env } from "./config/env.js";
import { closeDatabaseConnection } from "./database/client.js";

const server = app.listen(env.PORT, () => {
  console.log(`Fun2Learn backend listening on port ${env.PORT}`);
});

let shutdownStarted = false;

async function shutdown(signal) {
  if (shutdownStarted) return;
  shutdownStarted = true;
  console.log(`Received ${signal}; shutting down`);

  server.close(async () => {
    await closeDatabaseConnection();
    process.exit(0);
  });

  setTimeout(() => process.exit(1), 10_000).unref();
}

process.on("SIGINT", () => shutdown("SIGINT"));
process.on("SIGTERM", () => shutdown("SIGTERM"));
