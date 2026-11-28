import type { History } from '../types';

const KEY = 'pmo:private-session';

/** What the browser keeps of a private session. It lives in sessionStorage, so it dies with the tab. */
export interface PrivateSession {
  chatId: string | null;
  title: string;
  history: History;
}

export function loadPrivateSession(): PrivateSession | null {
  try {
    const raw = sessionStorage.getItem(KEY);
    if (!raw) return null;
    const session = JSON.parse(raw) as PrivateSession;
    if (session && typeof session === 'object' && session.history?.messages) return session;
  } catch {
    /* storage unavailable or corrupt: start clean */
  }
  return null;
}

export function savePrivateSession(session: PrivateSession) {
  try {
    sessionStorage.setItem(KEY, JSON.stringify(session));
  } catch {
    /* storage full or blocked: the session stays in memory only */
  }
}

export function clearPrivateSession() {
  try {
    sessionStorage.removeItem(KEY);
  } catch {
    /* nothing to clear */
  }
}
