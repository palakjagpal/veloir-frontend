import { api } from "../lib/api";

export async function getChatConversations() {
  const response = await api("/api/chat/conversations");
  return response.data || [];
}

export async function getChatMessages(conversationId, options = {}) {
  const params = new URLSearchParams();
  if (options.before) params.set("before", options.before);
  if (options.limit) params.set("limit", String(options.limit));
  const suffix = params.toString() ? `?${params.toString()}` : "";
  const response = await api(`/api/chat/conversations/${conversationId}/messages${suffix}`);
  return response.data || [];
}

export async function startBikeConversation(bikeId) {
  const response = await api("/api/chat/conversations", {
    method: "POST",
    body: JSON.stringify({ bikeId }),
  });
  return response.data;
}

export async function sendChatMessage(conversationId, text) {
  const response = await api(`/api/chat/conversations/${conversationId}/messages`, {
    method: "POST",
    body: JSON.stringify({ text }),
  });
  return response.data;
}

export async function markChatRead(conversationId) {
  return api(`/api/chat/conversations/${conversationId}/read`, { method: "PATCH" });
}
