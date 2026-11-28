import { defineStore } from 'pinia';
import { computed, ref, watch } from 'vue';
import { api, ApiError } from '../lib/api';
import { addMessage, branch, deepest, dropUnfinished, removeMessage, siblingsOf } from '../lib/history';
import { clearPrivateSession, loadPrivateSession, savePrivateSession } from '../lib/privateSession';
import { router } from '../router';
import type { History, Message } from '../types';
import { useChatListStore } from './chatList';
import { useModeStore } from './mode';

const PRIVATE_PREFIX = 'private:';
const emptyHistory = (): History => ({ messages: {}, currentId: null });

/**
 * The chat session, modelled on Open WebUI: a message tree plus a current leaf.
 * Private turns are flagged and kept in memory only. The server never stores them.
 */
export const useChatStore = defineStore('chat', () => {
  const mode = useModeStore();
  const list = useChatListStore();

  /** Saved chat id, `private:<uuid>` for a chat that never had a normal turn, or null for a new chat. */
  const chatId = ref<string | null>(null);
  const title = ref('New chat');
  const history = ref<History>(emptyHistory());
  const sending = ref(false);
  /** Text put back in the input when the user stops a request. */
  const draft = ref('');

  /** Short message shown when the session enters or leaves private mode. */
  const notice = ref('');
  let noticeTimer: ReturnType<typeof setTimeout> | undefined;

  // A reload inside the same tab restores the private session. A new tab starts clean.
  const restored = loadPrivateSession();
  if (restored) {
    chatId.value = restored.chatId;
    title.value = restored.title;
    history.value = dropUnfinished(restored.history);
    mode.enterPrivate();
  }

  // The state machine has two states. Private turns follow the mode: kept in sessionStorage while private, erased otherwise.
  watch(
    [history, chatId, title, () => mode.isPrivate],
    () => {
      if (mode.isPrivate) savePrivateSession({ chatId: chatId.value, title: title.value, history: history.value });
      else clearPrivateSession();
    },
    { deep: true },
  );

  watch(
    () => mode.isPrivate,
    (isPrivate) => {
      notice.value = isPrivate
        ? 'This conversation is private. Nothing from now on is saved.'
        : 'Back to normal mode. The private messages were removed.';
      clearTimeout(noticeTimer);
      noticeTimer = setTimeout(() => (notice.value = ''), 5000);
    },
  );

  let controller: AbortController | null = null;
  let pending: { userId: string; assistantId: string; removeUser: boolean; userParentId: string | null } | null = null;

  const messages = computed(() => branch(history.value, history.value.currentId));
  const savedChatId = computed(() => (chatId.value && !chatId.value.startsWith(PRIVATE_PREFIX) ? chatId.value : null));

  function reset() {
    stop();
    chatId.value = null;
    title.value = 'New chat';
    history.value = emptyHistory();
    draft.value = '';
    mode.leavePrivate();
  }

  function newChat() {
    reset();
  }

  async function loadChat(id: string) {
    reset();
    try {
      const chat = await api.getChat(id);
      for (const m of Object.values(chat.history.messages)) m.childrenIds ??= [];
      chatId.value = chat.id;
      title.value = chat.title;
      history.value = chat.history;
    } catch (e) {
      if (e instanceof ApiError && e.status === 404) await router.replace('/');
      else throw e;
    }
  }

  async function send(text: string) {
    const content = text.trim();
    if (!content || sending.value) return;
    const user: Message = {
      id: crypto.randomUUID(),
      parentId: history.value.currentId,
      childrenIds: [],
      role: 'user',
      content,
      done: true,
      private: mode.isPrivate,
    };
    addMessage(history.value, user);
    await respond(user, true);
  }

  async function regenerate(assistantId: string) {
    const assistant = history.value.messages[assistantId];
    const user = assistant?.parentId ? history.value.messages[assistant.parentId] : undefined;
    if (!user || sending.value) return;
    await respond(user, false);
  }

  async function respond(user: Message, removeUser: boolean) {
    const assistant: Message = {
      id: crypto.randomUUID(),
      parentId: user.id,
      childrenIds: [],
      role: 'assistant',
      content: '',
      done: false,
      private: mode.isPrivate,
    };
    // Earlier turns, needed only in private mode, where the server keeps nothing.
    const prior = branch(history.value, user.parentId).map((m) => ({ role: m.role, content: m.content }));
    addMessage(history.value, assistant);
    history.value.currentId = assistant.id;
    sending.value = true;
    controller = new AbortController();
    pending = { userId: user.id, assistantId: assistant.id, removeUser, userParentId: user.parentId };
    const signal = controller.signal;

    try {
      const res = await api.complete(
        {
          mode: mode.mode,
          chatId: mode.isPrivate ? undefined : savedChatId.value,
          id: assistant.id,
          parentId: user.parentId,
          userMessage: { id: user.id, content: user.content },
          ...(mode.isPrivate ? { messages: prior } : {}),
        },
        signal,
      );
      const live = history.value.messages[assistant.id];
      if (!live) return;
      live.content = res.message.content;
      live.model = res.message.model;
      live.done = true;

      if (res.mode === 'private') {
        // Manifest flagged the turn. Nothing was stored. Switch the session to private.
        user.private = true;
        live.private = true;
        mode.enterPrivate();
        if (!chatId.value) chatId.value = `${PRIVATE_PREFIX}${crypto.randomUUID()}`;
      } else if (res.chatId && !savedChatId.value) {
        chatId.value = res.chatId;
        title.value = user.content.length > 40 ? `${user.content.slice(0, 40)}…` : user.content;
        // Same as Open WebUI: move the URL without remounting.
        await router.replace(`/c/${res.chatId}`);
        void refreshList(res.chatId);
      } else if (res.chatId) {
        void refreshList(res.chatId);
      }
    } catch (e) {
      if (signal.aborted) return; // stop() already cleaned up
      const live = history.value.messages[assistant.id];
      if (live) {
        live.done = true;
        live.error = e instanceof Error ? e.message : 'Something went wrong.';
      }
    } finally {
      if (controller?.signal === signal) {
        controller = null;
        pending = null;
        sending.value = false;
      }
    }
  }

  /** The sidebar picks up the new title once the background title job finishes. */
  async function refreshList(id: string) {
    await list.refresh();
    setTimeout(async () => {
      await list.refresh();
      const item = list.items.find((i) => i.id === id);
      if (item && chatId.value === id) title.value = item.title;
    }, 2500);
  }

  /** Aborts the request. The server cancels the Manifest call and stores nothing. */
  function stop() {
    if (!controller || !pending) return;
    const { userId, assistantId, removeUser, userParentId } = pending;
    const text = history.value.messages[userId]?.content ?? '';
    controller.abort();
    controller = null;
    pending = null;
    sending.value = false;
    removeMessage(history.value, assistantId);
    if (removeUser) {
      removeMessage(history.value, userId);
      history.value.currentId = userParentId;
      draft.value = text;
    } else {
      history.value.currentId = deepest(history.value, userId);
    }
  }

  /** Version arrows on a message: move to the previous or next sibling. */
  function switchSibling(messageId: string, delta: -1 | 1) {
    const message = history.value.messages[messageId];
    if (!message) return;
    const siblings = siblingsOf(history.value, message);
    const target = siblings[siblings.indexOf(messageId) + delta];
    if (target) history.value.currentId = deepest(history.value, target);
  }

  function siblingInfo(message: Message) {
    const siblings = siblingsOf(history.value, message);
    return { index: siblings.indexOf(message.id), total: siblings.length };
  }

  /** Leaves private mode: private turns are dropped, the session returns to normal. */
  function leavePrivateMode() {
    stop();
    const h = history.value;
    // Land on the nearest normal ancestor of the current leaf.
    let landing = h.currentId;
    while (landing && h.messages[landing]?.private) landing = h.messages[landing].parentId;
    for (const m of Object.values(h.messages)) if (m.private) removeMessage(h, m.id);
    h.currentId = landing && h.messages[landing] ? deepest(h, landing) : null;
    if (chatId.value?.startsWith(PRIVATE_PREFIX)) {
      chatId.value = null;
      title.value = 'New chat';
    }
    mode.leavePrivate();
  }

  return {
    chatId,
    title,
    history,
    messages,
    sending,
    draft,
    notice,
    newChat,
    loadChat,
    send,
    regenerate,
    stop,
    switchSibling,
    siblingInfo,
    leavePrivateMode,
  };
});
