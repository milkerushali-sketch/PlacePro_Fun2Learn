import { findRoadmapNodeWithDomain } from "../repositories/assessmentRepository.js";
import {
  createConversation,
  findConversationForStudent,
  insertChatMessage,
  listConversationsForStudent,
  listMessagesForConversation,
  updateConversationTitle,
} from "../repositories/chatRepository.js";
import { AppError } from "../utils/errors.js";
import { buildChatbotSystemPrompt } from "./aiPrompts.js";
import { getStudentAnalytics } from "./analyticsService.js";
import { generateText, wrapUntrustedInput } from "./geminiService.js";

export async function getStudentConversations(studentProfileId, options) {
  const rows = await listConversationsForStudent(studentProfileId, options);
  return rows.map((r) => ({
    id: r.id,
    roadmapNodeId: r.roadmap_node_id,
    topicTitle: r.topic_title || null,
    title: r.title,
    contextType: r.context_type,
    createdAt: r.created_at,
    updatedAt: r.updated_at,
  }));
}

export async function startConversation({ studentProfileId, roadmapNodeId = null, title = "New conversation", contextType = "GENERAL" }) {
  let validNodeId = null;
  if (roadmapNodeId) {
    const node = await findRoadmapNodeWithDomain(roadmapNodeId);
    if (!node) throw new AppError("Selected roadmap topic was not found.", 404, "NOT_FOUND");
    validNodeId = node.id;
  }
  const conv = await createConversation({
    studentProfileId,
    roadmapNodeId: validNodeId,
    title,
    contextType,
  });
  return {
    id: conv.id,
    roadmapNodeId: conv.roadmap_node_id,
    title: conv.title,
    contextType: conv.context_type,
    createdAt: conv.created_at,
    updatedAt: conv.updated_at,
    messages: [],
  };
}

export async function getConversationWithMessages(conversationId, studentProfileId) {
  const conversation = await findConversationForStudent(conversationId, studentProfileId);
  if (!conversation) throw new AppError("Conversation not found.", 404, "NOT_FOUND");
  const messages = await listMessagesForConversation(conversationId, 60);
  return {
    conversation: {
      id: conversation.id,
      roadmapNodeId: conversation.roadmap_node_id,
      topicTitle: conversation.topic_title || null,
      title: conversation.title,
      contextType: conversation.context_type,
      createdAt: conversation.created_at,
      updatedAt: conversation.updated_at,
    },
    messages: messages.map((m) => ({
      id: m.id,
      role: m.role,
      content: m.content,
      createdAt: m.created_at,
    })),
  };
}

export async function sendChatMessage({ conversationId, studentProfileId, content, requestId = null }) {
  const conversation = await findConversationForStudent(conversationId, studentProfileId);
  if (!conversation) throw new AppError("Conversation not found.", 404, "NOT_FOUND");

  const priorMessages = await listMessagesForConversation(conversationId, 16);
  const topicContext = conversation.topic_title
    ? { title: conversation.topic_title, description: conversation.topic_description }
    : null;

  let analyticsContext = null;
  try {
    analyticsContext = await getStudentAnalytics(studentProfileId);
  } catch {
    analyticsContext = null;
  }

  const systemInstruction = buildChatbotSystemPrompt({ topicContext, analyticsContext });
  const wrappedPrompt = wrapUntrustedInput("student_input", content);

  // Call Gemini BEFORE storing user+assistant turns so failed/unconfigured requests leave clean state
  const aiResult = await generateText({
    feature: "chatbot",
    systemInstruction,
    prompt: wrappedPrompt,
    history: priorMessages.map((m) => ({ role: m.role, content: m.content })),
    temperature: 0.55,
    maxOutputTokens: 1200,
    requestId,
    studentProfileId,
  });

  const userMsg = await insertChatMessage({
    conversationId,
    role: "user",
    content,
  });
  const assistantMsg = await insertChatMessage({
    conversationId,
    role: "assistant",
    content: aiResult.text,
    metadataJson: { model: aiResult.model },
  });

  if (priorMessages.length === 0) {
    const autoTitle = content.trim().slice(0, 64) + (content.trim().length > 64 ? "…" : "");
    await updateConversationTitle(conversationId, autoTitle);
  }

  return {
    userMessage: {
      id: userMsg.id,
      role: userMsg.role,
      content: userMsg.content,
      createdAt: userMsg.created_at,
    },
    assistantMessage: {
      id: assistantMsg.id,
      role: assistantMsg.role,
      content: assistantMsg.content,
      createdAt: assistantMsg.created_at,
    },
  };
}
