import { api } from "@/lib/api"
import type {
  ChatDTO,
  ChatWithMessagesDTO,
  SuccessResponse,
} from "@/types/dtos"
import type {
  NewMessageInput,
  UpdateChatTitleInput,
} from "@help-me-journal/shared/schema/chat.schema"
import { useMutation, useQueryClient } from "@tanstack/react-query"

export function useCreateChat() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: async (newChat: NewMessageInput) => {
      const { data } = await api.post<SuccessResponse<ChatWithMessagesDTO>>(
        "/chats",
        newChat
      )
      return data.data
    },
    onSuccess: (chat) => {
      queryClient.setQueryData(["chats", chat.id], chat)
    },
    onSettled: () => {
      queryClient.invalidateQueries({ queryKey: ["chats"], exact: true })
    },
  })
}

export function useAskChat() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: async ({
      chatId,
      ...message
    }: NewMessageInput & { chatId: string }) => {
      const { data } = await api.put<SuccessResponse<ChatWithMessagesDTO>>(
        `/chats/${chatId}/query`,
        message
      )
      return data.data
    },
    onSuccess: (chat) => {
      queryClient.setQueryData(["chats", chat.id], chat)
    },
  })
}

export function useUpdateChatTitle() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: async ({
      chatId,
      newTitle,
    }: UpdateChatTitleInput & { chatId: string }) => {
      const { data } = await api.put<SuccessResponse<ChatDTO>>(
        `/chats/${chatId}/title`,
        { newTitle }
      )
      return data.data
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["chats"] })
    },
  })
}

export function useDeleteChat() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: async (chatId: string) => {
      await api.delete<SuccessResponse<null>>(`/chats/${chatId}`)
    },
    onSuccess: (_, chatId) => {
      queryClient.removeQueries({ queryKey: ["chats", chatId] })
      queryClient.invalidateQueries({ queryKey: ["chats"], exact: true })
    },
  })
}
