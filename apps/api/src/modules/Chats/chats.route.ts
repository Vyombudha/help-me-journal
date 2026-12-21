import { Hono } from "hono";
import type { AppEnv } from "../../shared/types/hono.js";
import { ChatsController } from "./chats.controller.js";
const ChatsRouter = new Hono<AppEnv>();

ChatsRouter.get("/", ...ChatsController.getAll);

ChatsRouter.post("/", ...ChatsController.new);

ChatsRouter.get("/:chatId", ...ChatsController.get);

ChatsRouter.put("/:chatId/query", ...ChatsController.addMessage);

ChatsRouter.put("/:chatId/title", ...ChatsController.updateTitle);

ChatsRouter.delete("/:chatId", ...ChatsController.delete);

export { ChatsRouter };
