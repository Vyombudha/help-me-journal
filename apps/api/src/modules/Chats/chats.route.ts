import { Hono } from "hono";
import type { AppEnv } from "../../shared/types/hono.js";
import { WorkspacesController } from "./chats.controller.js";
const ChatsRouter = new Hono<AppEnv>();

ChatsRouter.get("/", ...WorkspacesController.getAll);

ChatsRouter.post("/", ...WorkspacesController.new);

ChatsRouter.get("/:chatId", ...WorkspacesController.get);

ChatsRouter.put("/:chatId", ...WorkspacesController.put);

ChatsRouter.delete("/:chatId", ...WorkspacesController.delete);

export { ChatsRouter as WorkspacesRouter };
