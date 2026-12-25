import { Router } from "express";
import { checkDatabaseConnection } from "../database/client.js";

const router = Router();

router.get("/", async (req, res) => {
  const database = await checkDatabaseConnection();

  res.status(database.configured && !database.reachable ? 503 : 200).json({
    success: true,
    data: {
      service: "Fun2Learn Backend",
      status: database.configured && !database.reachable ? "degraded" : "ok",
      database: database.configured
        ? database.reachable
          ? "connected"
          : "unreachable"
        : "not_configured",
      timestamp: new Date().toISOString(),
    },
  });
});

export default router;
