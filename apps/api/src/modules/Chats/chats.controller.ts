import { ChatsService } from "./chats.service.js";
import { createFactory } from "hono/factory";
import type { AppEnv } from "../../shared/types/hono.js";
import { sValidator } from "@hono/standard-validator";
import {
  ChatIdParamSchema,
  NewMessageInput,
  NewMessageSchema,
  UpdateChatTitleInput,
  UpdateChatTitleSchema,
} from "@help-me-journal/shared/schema/chat.schema";

const factory = createFactory<AppEnv>();

const newChat = factory.createHandlers(
  sValidator("json", NewMessageSchema),
  async (c) => {
    const userId = c.get("userId");
    const { query, pageId } = c.req.valid("json");
    const chat = await ChatsService.new(userId, query, pageId);

    return c.json(
      {
        success: true,
        data: chat,
      },
      200,
    );
  },
);

const getAllChats = factory.createHandlers(async (c) => {
  const userId = c.get("userId");

  const chats = await ChatsService.getAll(userId);

  return c.json(
    {
      success: true,
      data: chats,
    },
    200,
  );
});

const getChat = factory.createHandlers(
  sValidator("param", ChatIdParamSchema),
  async (c) => {
    const userId = c.get("userId");
    const { chatId } = c.req.valid("param");

    const chat = await ChatsService.get(userId, chatId);

    return c.json(
      {
        success: true,
        data: chat,
      },
      200,
    );
  },
);

const updateChatTitle = factory.createHandlers(
  sValidator("param", ChatIdParamSchema),
  sValidator("json", UpdateChatTitleSchema),
  async (c) => {
    const userId = c.get("userId");
    const { chatId } = c.req.valid("param");
    const body: UpdateChatTitleInput = c.req.valid("json");

    const updatedChat = await ChatsService.updateTitle(
      userId,
      chatId,
      body.newTitle,
    );

    return c.json(
      {
        success: true,
        data: updatedChat,
      },
      200,
    );
  },
);

const addChatMessage = factory.createHandlers(
  sValidator("param", ChatIdParamSchema),
  sValidator("json", NewMessageSchema),
  async (c) => {
    const userId = c.get("userId");
    const { chatId } = c.req.valid("param");
    const body: NewMessageInput = c.req.valid("json");

    const updatedChat = await ChatsService.ask({
      userId,
      chatId,
      query: body.query,
      pageId: body.pageId,
    });

    return c.json(
      {
        success: true,
        data: updatedChat,
      },
      200,
    );
  },
);

const deleteChat = factory.createHandlers(
  sValidator("param", ChatIdParamSchema),
  async (c) => {
    const userId = c.get("userId");
    const { chatId } = c.req.valid("param");

    await ChatsService.delete(userId, chatId);

    return c.json(
      {
        success: true,
        data: null,
      },
      200,
    );
  },
);

export const ChatsController = {
  new: newChat,
  get: getChat,
  getAll: getAllChats,
  updateTitle: updateChatTitle,
  addMessage: addChatMessage,
  delete: deleteChat,
};
