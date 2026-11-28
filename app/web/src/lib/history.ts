import type { History, Message } from '../types';

/** Linear list of messages from the root down to `id`. */
export function branch(history: History, id: string | null): Message[] {
  const list: Message[] = [];
  let current = id;
  for (let i = 0; current && i < 5000; i++) {
    const m = history.messages[current];
    if (!m) break;
    list.unshift(m);
    current = m.parentId;
  }
  return list;
}

/** Follows the last child down to a leaf. */
export function deepest(history: History, id: string): string {
  let current = id;
  for (let i = 0; i < 5000; i++) {
    const children = history.messages[current]?.childrenIds ?? [];
    if (!children.length) break;
    current = children[children.length - 1];
  }
  return current;
}

export function siblingsOf(history: History, message: Message): string[] {
  if (message.parentId) return history.messages[message.parentId]?.childrenIds ?? [message.id];
  return Object.values(history.messages)
    .filter((m) => m.parentId === null)
    .map((m) => m.id);
}

export function addMessage(history: History, message: Message) {
  history.messages[message.id] = message;
  if (message.parentId) {
    const parent = history.messages[message.parentId];
    if (parent && !parent.childrenIds.includes(message.id)) parent.childrenIds.push(message.id);
  }
}

export function removeMessage(history: History, id: string) {
  const m = history.messages[id];
  if (!m) return;
  if (m.parentId) {
    const parent = history.messages[m.parentId];
    if (parent) parent.childrenIds = parent.childrenIds.filter((c) => c !== id);
  }
  delete history.messages[id];
}

/** After a reload, drops replies that never finished, and user messages left without any reply. */
export function dropUnfinished(history: History): History {
  for (const m of Object.values(history.messages)) {
    if (m.role === 'assistant' && !m.done) {
      const parentId = m.parentId;
      removeMessage(history, m.id);
      const parent = parentId ? history.messages[parentId] : undefined;
      if (parent && parent.role === 'user' && !parent.childrenIds.length) removeMessage(history, parent.id);
    }
  }
  const current = history.currentId;
  if (!current || !history.messages[current]) {
    const roots = Object.values(history.messages).filter((m) => m.parentId === null);
    history.currentId = roots.length ? deepest(history, roots[roots.length - 1].id) : null;
  }
  return history;
}
