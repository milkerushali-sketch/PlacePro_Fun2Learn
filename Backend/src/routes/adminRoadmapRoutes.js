import { Router } from "express";
import { z } from "zod";
import { requireCsrf, requireRole } from "../middleware/auth.js";
import {
  listRoadmapNodes,
  setRoadmapNodeUnpublished,
  updateRoadmapNode,
} from "../repositories/roadmapRepository.js";
import { createRoadmapNode } from "../services/roadmapService.js";
import { AppError } from "../utils/errors.js";

const router = Router();
const createNodeSchema = z.object({
  parentId: z.string().uuid(),
  nodeType: z.enum(["BRANCH", "DOMAIN", "COMPANY", "TOPIC"]),
  slug: z.string().trim().min(1).max(100).regex(/^[a-z0-9]+(?:-[a-z0-9]+)*$/),
  title: z.string().trim().min(1).max(160),
  description: z.string().trim().max(4000).nullable().default(null),
  sortOrder: z.number().int().min(0).max(10000).default(0),
  isPublished: z.boolean().default(true),
}).strict();
const updateNodeSchema = z.object({
  title: z.string().trim().min(1).max(160),
  description: z.string().trim().max(4000).nullable(),
  sortOrder: z.number().int().min(0).max(10000),
  isPublished: z.boolean(),
}).strict().partial().refine((value) => Object.keys(value).length > 0);
const nodeIdSchema = z.string().uuid();

function parseOrThrow(schema, value) {
  const parsed = schema.safeParse(value);
  if (!parsed.success) {
    throw new AppError("A roadmap request value is invalid.", 400, "VALIDATION_ERROR", parsed.error.issues);
  }
  return parsed.data;
}

router.use(requireRole("ADMIN"));

router.get("/nodes", async (req, res) => {
  res.json({ success: true, data: { nodes: await listRoadmapNodes({ includeUnpublished: true }) } });
});

router.post("/nodes", requireCsrf, async (req, res) => {
  const input = parseOrThrow(createNodeSchema, req.body);
  const node = await createRoadmapNode(input);
  res.status(201).json({ success: true, data: { node } });
});

router.patch("/nodes/:nodeId", requireCsrf, async (req, res) => {
  const nodeId = parseOrThrow(nodeIdSchema, req.params.nodeId);
  const changes = parseOrThrow(updateNodeSchema, req.body);
  const node = await updateRoadmapNode(nodeId, changes);
  if (!node) throw new AppError("The requested roadmap item was not found.", 404, "NOT_FOUND");
  res.json({ success: true, data: { node } });
});

router.delete("/nodes/:nodeId", requireCsrf, async (req, res) => {
  const nodeId = parseOrThrow(nodeIdSchema, req.params.nodeId);
  const node = await setRoadmapNodeUnpublished(nodeId);
  if (!node) throw new AppError("The requested roadmap item was not found.", 404, "NOT_FOUND");
  res.json({ success: true, data: { node } });
});

export default router;
