import type { ChatListItem, CompletionRequest, CompletionResponse, History } from '../types';

export class ApiError extends Error {
  constructor(
    readonly status: number,
    message: string,
  ) {
    super(message);
  }
}

async function request<T>(url: string, init?: RequestInit): Promise<T> {
  const res = await fetch(url, init);
  if (!res.ok) {
    let message = res.statusText;
    try {
      const body = await res.json();
      message = Array.isArray(body.message) ? body.message.join(', ') : (body.message ?? message);
    } catch {
      /* keep status text */
    }
    throw new ApiError(res.status, message);
  }
  return res.json() as Promise<T>;
}

const json = (method: string, body: unknown): RequestInit => ({
  method,
  headers: { 'content-type': 'application/json' },
  body: JSON.stringify(body),
});

export const api = {
  listChats: (page = 1) =>
    request<{ items: ChatListItem[]; total: number; page: number; pageSize: number }>(`/api/chats?page=${page}`),
  getChat: (id: string) =>
    request<{ id: string; title: string; history: History }>(`/api/chats/${id}`),
  renameChat: (id: string, title: string) => request(`/api/chats/${id}`, json('PATCH', { title })),
  deleteChat: (id: string) => request(`/api/chats/${id}`, { method: 'DELETE' }),
  complete: (body: CompletionRequest, signal: AbortSignal) =>
    request<CompletionResponse>('/api/chat/completions', { ...json('POST', body), signal }),
};
