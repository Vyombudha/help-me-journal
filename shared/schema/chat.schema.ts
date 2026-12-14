import { z } from "zod";
import { PAGE_ICONS } from "../data/pageIcons";
import { WORKSPACE_STATUSES } from "../data/statuses";

export const NewChatSchema = z.object({
  prompt: z.string().min(1).max(1000),
});

export const NewMessageSchema = z.object({
  prompt: z.string().min(1).max(1000),
});

export const ChatIdParamSchema = z.object({
  chatId: z.uuid(),
});




export type NewChatInput = z.infer<typeof NewChatSchema>;
export type NewMessageInput = z.infer<typeof NewMessageSchema>;
