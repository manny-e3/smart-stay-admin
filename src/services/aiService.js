import { api } from './apiClient'

export const aiService = {
  async askCopilot({ task, context, prompt }) {
    return await api.post('/admin/ai/copilot', { task, context, prompt })
  },

  async sendGuestChat({ message, roomId, stayId, guestName }) {
    return await api.post('/admin/ai/guest-chat', { message, roomId, stayId, guestName })
  },
}

export default aiService
