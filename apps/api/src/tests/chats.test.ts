import { beforeEach, describe, expect, it, vi } from "vitest";
import { eq } from "drizzle-orm";
import { AIService } from "../modules/AI/index.js";
import { db } from "../../db";
import { chats, messages, users } from "../../db/schema";
import { makeApp, USER_1, USER_2, json } from "./test.setup";

const { embedMock, searchMock, generateMock } = vi.hoisted(() => ({
  embedMock: vi.fn(),
  searchMock: vi.fn(),
  generateMock: vi.fn(),
}));
const MOCK_VECTOR = Array(768).fill(0.1);
const MOCK_ANSWER = "This is a mocked AI response.";
const mockAI = () => {
  embedMock.mockResolvedValue(MOCK_VECTOR);

  searchMock.mockResolvedValue([]);
  generateMock.mockResolvedValue(MOCK_ANSWER);

  vi.spyOn(AIService, "embed").mockImplementation(embedMock);
  vi.spyOn(AIService, "search").mockImplementation(searchMock);
  vi.spyOn(AIService, "generate").mockImplementation(generateMock);
};

const createSeedChat = async (ownerId: string) => {
  const [chat] = await db
    .insert(chats)
    .values({
      ownerId,
      title: "Test chat",
    })
    .returning();

  return chat!;
};

describe("Chats API", () => {
  beforeEach(async () => {
    vi.clearAllMocks();
    mockAI();

    await db.delete(users);

    await makeApp(USER_1).request("/api/v1/workspaces", json("POST"));

    await makeApp(USER_2).request("/api/v1/workspaces", json("POST"));
  });

  describe("POST /api/v2/chats", () => {
    it("creates a chat and generates the first response", async () => {
      const app = makeApp(USER_1);
      const query = "What are my notes about React?";

      const res = await app.request("/api/v2/chats", json("POST", { query }));

      expect(res.status).toBe(200);

      const body: any = await res.json();
      const chat = body.data;

      expect(body.success).toBe(true);
      expect(chat.id).toBeDefined();
      expect(chat.ownerId).toBe(USER_1.id);
      expect(chat.title).toBe(query);

      expect(chat.messages).toHaveLength(2);

      expect(chat.messages[0].role).toBe("CLIENT");
      expect(chat.messages[0].text).toBe(query);

      expect(chat.messages[1].role).toBe("ASSISTANT");
      expect(chat.messages[1].text).toBe(MOCK_ANSWER);

      expect(embedMock).toHaveBeenCalledWith(query);
      expect(searchMock).toHaveBeenCalledWith(
        MOCK_VECTOR,
        USER_1.id,
        undefined,
      );
      expect(generateMock).toHaveBeenCalledOnce();

      const [savedChat] = await db
        .select()
        .from(chats)
        .where(eq(chats.id, chat.id));

      expect(savedChat).toBeDefined();
    });

    it("passes pageId to semantic retrieval when provided", async () => {
      const app = makeApp(USER_1);
      const pageId = crypto.randomUUID();

      const res = await app.request(
        "/api/v2/chats",
        json("POST", {
          query: "Summarize this page",
          pageId,
        }),
      );

      expect(res.status).toBe(200);

      expect(searchMock).toHaveBeenCalledWith(MOCK_VECTOR, USER_1.id, pageId);
    });

    it("rejects invalid request bodies", async () => {
      const app = makeApp(USER_1);

      const res = await app.request("/api/v2/chats", json("POST", {}));

      expect(res.status).toBe(400);
      expect(embedMock).not.toHaveBeenCalled();
    });

    it("does not save messages when AI generation fails", async () => {
      generateMock.mockRejectedValueOnce(new Error("AI generation failed"));

      const app = makeApp(USER_1);

      const res = await app.request(
        "/api/v2/chats",
        json("POST", {
          query: "This should fail",
        }),
      );

      expect(res.status).toBe(500);

      const savedChats = await db
        .select()
        .from(chats)
        .where(eq(chats.ownerId, USER_1.id));

      expect(savedChats).toHaveLength(1);

      const savedMessages = await db
        .select()
        .from(messages)
        .where(eq(messages.chatId, savedChats[0].id));

      expect(savedMessages).toHaveLength(0);
    });
  });

  describe("GET /api/v2/chats", () => {
    it("returns only the authenticated user's chats", async () => {
      await createSeedChat(USER_1.id);
      await createSeedChat(USER_2.id);

      const res = await makeApp(USER_1).request("/api/v2/chats");

      expect(res.status).toBe(200);

      const body: any = await res.json();

      expect(body.success).toBe(true);
      expect(body.data).toHaveLength(1);
      expect(body.data[0].ownerId).toBe(USER_1.id);
    });
  });

  describe("GET /api/v2/chats/:chatId", () => {
    it("returns a chat with its messages", async () => {
      const chat = await createSeedChat(USER_1.id);

      await db.insert(messages).values([
        {
          chatId: chat.id,
          role: "CLIENT",
          text: "Hello",
        },
        {
          chatId: chat.id,
          role: "ASSISTANT",
          text: "Hi!",
        },
      ]);

      const res = await makeApp(USER_1).request(`/api/v2/chats/${chat.id}`);

      expect(res.status).toBe(200);

      const body: any = await res.json();

      expect(body.data.id).toBe(chat.id);
      expect(body.data.messages).toHaveLength(2);
      expect(body.data.messages[0].text).toBe("Hello");
      expect(body.data.messages[1].text).toBe("Hi!");
    });

    it("returns 404 for a nonexistent chat", async () => {
      const res = await makeApp(USER_1).request(
        `/api/v2/chats/${crypto.randomUUID()}`,
      );

      expect(res.status).toBe(404);
    });
  });

  describe("PUT /api/v2/chats/:chatId/query", () => {
    it("appends a user message and assistant response", async () => {
      const chat = await createSeedChat(USER_1.id);
      await db.insert(messages).values({
        chatId: chat.id,
        role: "CLIENT",
        text: "Previous question",
      });
      const query = "What did I ask before?";

      const res = await makeApp(USER_1).request(
        `/api/v2/chats/${chat.id}/query`,
        json("PUT", { query }),
      );

      expect(res.status).toBe(200);

      const body: any = await res.json();

      expect(body.data.id).toBe(chat.id);
      expect(body.data.messages).toHaveLength(3);

      expect(body.data.messages[0].text).toBe("Previous question");
      expect(body.data.messages[1].role).toBe("CLIENT");
      expect(body.data.messages[1].text).toBe(query);
      expect(body.data.messages[2].role).toBe("ASSISTANT");
      expect(body.data.messages[2].text).toBe(MOCK_ANSWER);

      expect(embedMock).toHaveBeenCalledWith(query);
      expect(searchMock).toHaveBeenCalledWith(
        MOCK_VECTOR,
        USER_1.id,
        undefined,
      );
      expect(generateMock).toHaveBeenCalledOnce();
    });

    it("passes pageId to semantic retrieval when provided", async () => {
      const chat = await createSeedChat(USER_1.id);
      const pageId = crypto.randomUUID();

      const res = await makeApp(USER_1).request(
        `/api/v2/chats/${chat.id}/query`,
        json("PUT", {
          query: "Ask about this page",
          pageId,
        }),
      );

      expect(res.status).toBe(200);

      expect(searchMock).toHaveBeenCalledWith(MOCK_VECTOR, USER_1.id, pageId);
    });

    it("returns 404 when sending a message to a nonexistent chat", async () => {
      const res = await makeApp(USER_1).request(
        `/api/v2/chats/${crypto.randomUUID()}/query`,
        json("PUT", {
          query: "Hello",
        }),
      );

      expect(res.status).toBe(404);
      expect(embedMock).not.toHaveBeenCalled();
    });

    it("rejects invalid message bodies", async () => {
      const chat = await createSeedChat(USER_1.id);

      const res = await makeApp(USER_1).request(
        `/api/v2/chats/${chat.id}/query`,
        json("PUT", {}),
      );

      expect(res.status).toBe(400);
      expect(embedMock).not.toHaveBeenCalled();
    });
  });

  describe("PUT /api/v2/chats/:chatId/title", () => {
    it("updates a chat title", async () => {
      const chat = await createSeedChat(USER_1.id);

      const res = await makeApp(USER_1).request(
        `/api/v2/chats/${chat.id}/title`,
        json("PUT", {
          newTitle: "Updated title",
        }),
      );

      expect(res.status).toBe(200);

      const body: any = await res.json();

      expect(body.data.title).toBe("Updated title");
    });
  });

  describe("DELETE /api/v2/chats/:chatId", () => {
    it("deletes a chat", async () => {
      const chat = await createSeedChat(USER_1.id);

      const res = await makeApp(USER_1).request(
        `/api/v2/chats/${chat.id}`,
        json("DELETE"),
      );

      expect(res.status).toBe(200);

      const deletedChat = await db
        .select()
        .from(chats)
        .where(eq(chats.id, chat.id));

      expect(deletedChat).toHaveLength(0);
    });
  });

  describe("Chat ownership", () => {
    it("prevents another user from reading a chat", async () => {
      const chat = await createSeedChat(USER_1.id);

      const res = await makeApp(USER_2).request(`/api/v2/chats/${chat.id}`);

      expect(res.status).toBe(404);
    });

    it("prevents another user from sending messages to a chat", async () => {
      const chat = await createSeedChat(USER_1.id);

      const res = await makeApp(USER_2).request(
        `/api/v2/chats/${chat.id}/query`,
        json("PUT", {
          query: "Unauthorized message",
        }),
      );

      expect(res.status).toBe(404);
      expect(embedMock).not.toHaveBeenCalled();
    });

    it("prevents another user from updating a chat title", async () => {
      const chat = await createSeedChat(USER_1.id);

      const res = await makeApp(USER_2).request(
        `/api/v2/chats/${chat.id}/title`,
        json("PUT", {
          newTitle: "Hacked title",
        }),
      );

      expect(res.status).toBe(404);

      const [unchangedChat] = await db
        .select()
        .from(chats)
        .where(eq(chats.id, chat.id));

      expect(unchangedChat?.title).toBe("Test chat");
    });

    it("prevents another user from deleting a chat", async () => {
      const chat = await createSeedChat(USER_1.id);

      const res = await makeApp(USER_2).request(
        `/api/v2/chats/${chat.id}`,
        json("DELETE"),
      );

      expect(res.status).toBe(404);

      const [existingChat] = await db
        .select()
        .from(chats)
        .where(eq(chats.id, chat.id));

      expect(existingChat).toBeDefined();
    });
  });
});
