export interface Message {
  id: string;
  parentId: string | null;
  childrenIds: string[];
  role: 'user' | 'assistant';
  content: string;
  model?: string | null;
  done: boolean;
  error?: string | null;
  /** True for turns that happened in private mode. They live in the browser only. */
  private?: boolean;
}

export interface History {
  messages: Record<string, Message>;
  currentId: string | null;
}

export interface ChatListItem {
  id: string;
  title: string;
  createdAt: string;
  updatedAt: string;
}

export interface CompletionRequest {
  mode: 'normal' | 'private';
  chatId?: string | null;
  id: string;
  parentId: string | null;
  userMessage: { id: string; content: string };
  /** Private mode only: all earlier turns. */
  messages?: { role: 'user' | 'assistant'; content: string }[];
}

export interface CompletionResponse {
  chatId: string | null;
  mode: 'normal' | 'private';
  message: { id: string; parentId: string; role: 'assistant'; content: string; model: string; done: boolean };
}
