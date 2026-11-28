import type { ChatListItem, CompletionRequest, CompletionResponse, History } from '../types';

export class ApiError extends Error {
  constructor(
    readonly status: number,
    message: string,
  ) {
    super(message);
  }
}

/** The private mode contract, same header in both directions: see `server/src/manifest/manifest.service.ts`. */
const PRIVATE_HEADER = 'x-manifest-metadata-private';

async function send(url: string, init?: RequestInit): Promise<Response> {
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
  return res;
}

async function request<T>(url: string, init?: RequestInit): Promise<T> {
  return (await send(url, init)).json() as Promise<T>;
}

/** One turn. Sends the private header while the session is private; the reply's header says whether to switch. */
async function complete(body: CompletionRequest, isPrivate: boolean, signal: AbortSignal): Promise<CompletionResponse> {
  const init = json('POST', body);
  const headers = { ...init.headers, ...(isPrivate ? { [PRIVATE_HEADER]: 'true' } : {}) };
  const res = await send('/api/chat/completions', { ...init, headers, signal });
  const reply = (await res.json()) as CompletionResponse;
  return { ...reply, mode: res.headers.get(PRIVATE_HEADER) === 'true' ? 'private' : 'normal' };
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
  complete,
};
