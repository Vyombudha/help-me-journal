import { z } from "zod";

export const NewMessageSchema = z.object({
  query: z.string().min(1).max(1000),
  pageId: z.uuid().optional(),
  
});

export const UpdateChatTitleSchema = z.object({
  newTitle: z.string().min(1).max(20),
});

export const ChatIdParamSchema = z.object({
  chatId: z.uuid(),
});

export type UpdateChatTitleInput = z.infer<typeof UpdateChatTitleSchema>;
export type NewMessageInput = z.infer<typeof NewMessageSchema>;
