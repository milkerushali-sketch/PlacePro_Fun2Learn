import { Router } from "express";
import { getGeminiStatus } from "../services/geminiService.js";

const router = Router();

/**
 * Public, non-sensitive AI capability status.
 * Never returns API keys, credentials, or internal configuration details.
 */
router.get("/status", (req, res) => {
  res.json({
    success: true,
    data: getGeminiStatus(),
  });
});

export default router;
