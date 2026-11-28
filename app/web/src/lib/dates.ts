import type { ChatListItem } from '../types';

const DAY = 24 * 60 * 60 * 1000;

/** Groups chats the way Open WebUI's sidebar does: Today, Yesterday, Previous 7 days, Previous 30 days, Older. */
export function groupByDate(items: ChatListItem[], now = new Date()) {
  const startOfToday = new Date(now.getFullYear(), now.getMonth(), now.getDate()).getTime();
  const groups: { label: string; items: ChatListItem[] }[] = [
    { label: 'Today', items: [] },
    { label: 'Yesterday', items: [] },
    { label: 'Previous 7 days', items: [] },
    { label: 'Previous 30 days', items: [] },
    { label: 'Older', items: [] },
  ];
  for (const item of items) {
    const t = new Date(item.updatedAt).getTime();
    const index = t >= startOfToday ? 0 : t >= startOfToday - DAY ? 1 : t >= startOfToday - 7 * DAY ? 2 : t >= startOfToday - 30 * DAY ? 3 : 4;
    groups[index].items.push(item);
  }
  return groups.filter((g) => g.items.length);
}
