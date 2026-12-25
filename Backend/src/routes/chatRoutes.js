import { Router } from "express";
import { z } from "zod";
import { env } from "../config/env.js";
import { requireAuth, requireCsrf } from "../middleware/auth.js";
import { createRateLimit } from "../middleware/rateLimit.js";
import {
  getConversationWithMessages,
  getStudentConversations,
  sendChatMessage,
  startConversation,
} from "../services/chatService.js";
import { AppError } from "../utils/errors.js";

const router = Router();
const chatRateLimit = createRateLimit({ windowMs: 60_000, limit: env.AI_RATE_LIMIT_PER_MIN });

const uuidSchema = z.string().uuid();
const paginationSchema = z.object({
  limit: z.coerce.number().int().min(1).max(50).default(25),
  offset: z.coerce.number().int().min(0).default(0),
});
const createConversationSchema = z.object({
  roadmapNodeId: z.string().uuid().optional().nullable(),
  title: z.string().trim().min(1).max(160).optional(),
  contextType: z.enum(["GENERAL", "ROADMAP_TOPIC", "ASSESSMENT_REVIEW", "CODING_HELP"]).default("GENERAL"),
}).strict();

const messageSchema = z.object({
  content: z.string().trim().min(1).max(4000),
}).strict();

function parseOrThrow(schema, value) {
  const parsed = schema.safeParse(value);
  if (!parsed.success) {
    throw new AppError("A chat request value is invalid.", 400, "VALIDATION_ERROR", parsed.error.issues);
  }
  return parsed.data;
}

router.use(requireAuth);

router.get("/conversations", async (req, res) => {
  const { limit, offset } = parseOrThrow(paginationSchema, req.query);
  const conversations = await getStudentConversations(req.user.profileId, { limit, offset });
  res.json({ success: true, data: { conversations, limit, offset } });
});

router.post("/conversations", requireCsrf, async (req, res) => {
  const body = parseOrThrow(createConversationSchema, req.body || {});
  const conversation = await startConversation({
    studentProfileId: req.user.profileId,
    roadmapNodeId: body.roadmapNodeId || null,
    title: body.title || "New conversation",
    contextType: body.contextType,
  });
  res.status(201).json({ success: true, data: { conversation } });
});

router.get("/conversations/:conversationId", async (req, res) => {
  const conversationId = parseOrThrow(uuidSchema, req.params.conversationId);
  const data = await getConversationWithMessages(conversationId, req.user.profileId);
  res.json({ success: true, data });
});

router.post("/conversations/:conversationId/messages", requireCsrf, chatRateLimit, async (req, res) => {
  const conversationId = parseOrThrow(uuidSchema, req.params.conversationId);
  const { content } = parseOrThrow(messageSchema, req.body);
  const result = await sendChatMessage({
    conversationId,
    studentProfileId: req.user.profileId,
    content,
    requestId: req.requestId,
  });
  res.status(201).json({ success: true, data: result });
});

export default router;
