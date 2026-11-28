import { useCallback, useRef, useState } from 'react';
import * as ImagePicker from 'expo-image-picker';
import { motion } from '../../theme/tokens';
import { mockReplies } from '../../mocks/chat';
import { ChatItem } from './types';

/** Demo-only conversation driver: read receipt, typing, then a staggered bot answer. */
export function useMockChat(initial: ChatItem[]) {
  const [items, setItems] = useState<ChatItem[]>(initial);
  const [typing, setTyping] = useState(false);
  const replyIndex = useRef(0);
  const seq = useRef(0);
  const nextId = (p: string) => `${p}-${Date.now()}-${seq.current++}`;

  const answer = useCallback(() => {
    setTimeout(() => {
      setItems((prev) => prev.map((it) => (it.kind === 'user' || it.kind === 'image' ? { ...it, status: 'read' } : it)));
      setTyping(true);
      setTimeout(() => {
        setTyping(false);
        const bubbles = mockReplies[replyIndex.current++ % mockReplies.length];
        setItems((prev) => [...prev, { id: nextId('bot'), kind: 'bot', bubbles, animate: true }]);
      }, motion.typingDelay * 2);
    }, motion.readDelay);
  }, []);

  const send = useCallback(
    (text: string) => {
      setItems((prev) => [...prev, { id: nextId('user'), kind: 'user', text, status: 'sent' }]);
      answer();
    },
    [answer],
  );

  const attach = useCallback(async () => {
    const result = await ImagePicker.launchImageLibraryAsync({ mediaTypes: ['images'], quality: 0.8 });
    if (result.canceled || !result.assets[0]) return;
    const a = result.assets[0];
    setItems((prev) => [
      ...prev,
      { id: nextId('img'), kind: 'image', source: { uri: a.uri }, width: a.width, height: a.height, status: 'sent' },
    ]);
    answer();
  }, [answer]);

  return { items, typing, send, attach };
}
