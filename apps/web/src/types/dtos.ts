// Shared API types for Help Me Journal.

import type { Mood } from "@help-me-journal/shared/data/moods"
import type { WorkspaceStatus } from "@help-me-journal/shared/data/statuses"
import type { PageIconName } from "@help-me-journal/shared/icons"
import type { IconName } from "lucide-react/dynamic"

// ---- Resources ----
export interface UserDTO {
  id: string // Clerk user ID
  email: string
  name: string | null
  createdAt: string
  updatedAt: string
}

export interface WorkspaceDTO {
  id: string // UUID
  name: string
  description: string
  isDefault: boolean
  ownerId: string
  icon: PageIconName
  createdAt: string
  updatedAt: string
  status: WorkspaceStatus
}

export interface PageDTO {
  id: string // UUID
  title: string
  content: string
  workspaceId: string
  templateConfig: Record<string, unknown> | null
  moods: Mood[]
  icon: IconName
  createdAt: string
  updatedAt: string
}

export interface GetAllPagesDTO {
  id: string
  title: string
  icon: IconName
}
// ---- Responses ----
export interface SuccessResponse<T> {
  success: true
  data: T
}

export interface ErrorResponse {
  success: false
  message: string
}

export type ApiResponse<T> = SuccessResponse<T> | ErrorResponse

// ---- Chats ----
export type ChatRole = "CLIENT" | "SYSTEM" | "ASSISTANT"

export interface ChatDTO {
  id: string // UUID
  title: string
  ownerId: string
  createdAt: string
  updatedAt: string
}

export interface MessageDTO {
  id: string // UUID
  text: string
  role: ChatRole
  chatId: string
  createdAt: string
  updatedAt: string
}

// Returned by create, get one, and ask
export interface ChatWithMessagesDTO extends ChatDTO {
  messages: MessageDTO[]
}

// ---- Request bodies ----
// POST /chats and PUT /chats/:chatId/query
export interface NewMessageDTO {
  query: string // 1-1000 characters
  pageId?: string // limit the search to one page
}

// PUT /chats/:chatId/title
export interface UpdateChatTitleDTO {
  newTitle: string // 1-20 characters
}
