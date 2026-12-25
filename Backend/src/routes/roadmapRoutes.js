import { Router } from "express";
import { z } from "zod";
import { requireAuth, requireCsrf } from "../middleware/auth.js";
import {
  findRoadmapNode,
  listStudentRoadmapProgress,
  startStudentRoadmapNode,
} from "../repositories/roadmapRepository.js";
import { getPublishedRoadmap } from "../services/roadmapService.js";
import { AppError } from "../utils/errors.js";

const router = Router();
const nodeIdSchema = z.string().uuid();
const startProgressSchema = z.object({ status: z.literal("IN_PROGRESS") }).strict();

function parseOrThrow(schema, value) {
  const parsed = schema.safeParse(value);
  if (!parsed.success) {
    throw new AppError("A roadmap request value is invalid.", 400, "VALIDATION_ERROR", parsed.error.issues);
  }
  return parsed.data;
}

router.get("/", async (req, res) => {
  res.json({ success: true, data: { nodes: await getPublishedRoadmap() } });
});

router.get("/progress", requireAuth, async (req, res) => {
  const progress = await listStudentRoadmapProgress(req.user.profileId);
  res.json({ success: true, data: { progress } });
});

router.post("/nodes/:nodeId/progress", requireAuth, requireCsrf, async (req, res) => {
  const nodeId = parseOrThrow(nodeIdSchema, req.params.nodeId);
  parseOrThrow(startProgressSchema, req.body);
  const node = await findRoadmapNode(nodeId);
  if (!node || !node.is_published || node.node_type !== "TOPIC") {
    throw new AppError("The requested roadmap topic was not found.", 404, "NOT_FOUND");
  }

  const progress = await startStudentRoadmapNode(req.user.profileId, nodeId);
  res.status(200).json({ success: true, data: { progress } });
});

export default router;
