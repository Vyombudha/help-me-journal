import { and, asc, desc, eq, inArray } from "drizzle-orm";
import { db } from "../../../db/index.js";
import { chats, messages, type CHAT_ROLE } from "../../../db/schema.js";
import { AppError, NotFoundError } from "../../shared/errors/AppError.js";
import { env } from "cloudflare:workers";
import { ChunksService } from "../Chunks/index.js";
import { AIService } from "../AI/index.js";

const buildContent = (context: string) =>
  `Answer using the user's notes below.If they don't contain the answer, say so.  NOTES:${context || "(nothing found)"}`;

const owned = (ownerId: string, chatId: string) =>
  and(eq(chats.id, chatId), eq(chats.ownerId, ownerId));

const getTitle = (query: string) => {
  const clean = query.trim().replace(/\s+/g, " ");
  if (!clean) return "New chat";
  return clean.length > 40 ? `${clean.slice(0, 40)}…` : clean;
};

const createChat = async (ownerId: string, title: string) => {
  const [chat] = await db.insert(chats).values({ ownerId, title }).returning();
  return chat!;
};

const createAndAsk = async (userId: string, query: string, pageId?: string) => {
  const chat = await createChat(userId, getTitle(query));
  await ask({
    userId,
    chatId: chat.id,
    query,
    pageId,
  });
  return getChat(userId, chat.id);
};

const getAllChats = async (ownerId: string) => {
  const userChats = await db
    .select()
    .from(chats)
    .where(eq(chats.ownerId, ownerId))
    .orderBy(desc(chats.createdAt));
  return userChats;
};

const getChat = async (ownerId: string, chatId: string) => {
  const [chat] = await db.select().from(chats).where(owned(ownerId, chatId));
  if (!chat) throw new NotFoundError("Chat not found");

  const history = await db
    .select()
    .from(messages)
    .where(eq(messages.chatId, chatId))
    .orderBy(asc(messages.createdAt));

  return { ...chat, messages: history };
};

const updateChatTitle = async (
  ownerId: string,
  chatId: string,
  newTitle: string,
) => {
  const [chat] = await db
    .update(chats)
    .set({ title: newTitle })
    .where(owned(ownerId, chatId))
    .returning();
  if (!chat) throw new NotFoundError("Chat not found");
  return chat;
};

const deleteChat = async (ownerId: string, chatId: string) => {
  const deleted = await db
    .delete(chats)
    .where(owned(ownerId, chatId))
    .returning({ id: chats.id });
  if (deleted.length === 0) throw new NotFoundError("Chat not found");
};

const addMessage = async (chatId: string, role: CHAT_ROLE, text: string) => {
  const [message] = await db
    .insert(messages)
    .values({ chatId, role, text })
    .returning();

  return message;
};

type AskInput = {
  userId: string;
  chatId: string;
  query: string;
  pageId?: string;
};

export const ask = async ({ userId, chatId, query, pageId }: AskInput) => {
  // 1. ownership check + history
  const chat = await ChatsService.get(userId, chatId);

  // 2. embed the question
  const vector = await AIService.embed(query);

  // 3. search this user's vectors
  const { matches } = await env.VECTORIZE.query(vector, {
    topK: 5,
    namespace: userId,
    ...(pageId && { filter: { pageId } }),
  });

  // 4. get the text, skipping stale chunks
  const ids = matches.map((m) => m.id);
  const rows = await ChunksService.getCurrentByIds(userId, ids);

  const context = rows.map((r) => r.text).join("\n\n---\n\n");

  // 5. ask the model
  const answer = await AIService.generate([
    {
      role: "system",
      content: buildContent(context),
    },
    ...chat.messages.map((m) => ({
      role: m.role === "CLIENT" ? ("user" as const) : ("assistant" as const),
      content: m.text,
    })),
    { role: "user", content: query },
  ]);

  if (!answer) throw new AppError("Model returned no answer", 500);

  // 6. save both sides
  await addMessage(chatId, "CLIENT", query);
  await addMessage(chatId, "ASSISTANT", answer);
  return getChat(userId, chatId);
};

export const ChatsService = {
  get: getChat,
  getAll: getAllChats,
  new: createAndAsk,
  updateTitle: updateChatTitle,
  delete: deleteChat,
  ask,
};
