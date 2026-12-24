import { useQuery } from "@tanstack/react-query"
import { api } from "../lib/api"
import type {
  SuccessResponse,
  ChatDTO,
  ChatWithMessagesDTO,
} from "@/types/dtos"
export function useChats() {
  return useQuery({
    queryKey: ["chats"],
    queryFn: async () => {
      const { data } = await api.get<SuccessResponse<ChatDTO[]>>("/chats")
      return data.data
    },
  })
}
export function useChat(chatId: string | undefined) {
  return useQuery({
    queryKey: ["chats", chatId],
    enabled: !!chatId,
    queryFn: async () => {
      const { data } = await api.get<SuccessResponse<ChatWithMessagesDTO>>(
        `/chats/${chatId}`
      )
      return data.data
    },
  })
}
