import { router, useLocalSearchParams } from 'expo-router';
import { ChatScreen } from '../components/chat/ChatScreen';
import { useMockChat } from '../components/chat/useMockChat';
import { mockConversation, mockImageExchange } from '../mocks/chat';

/** Demo chat. ?image=0 hides the image example, ?top=1 starts at the top, ?private=1 shows private mode. */
export default function ChatRoute() {
  const { image, top, private: priv } = useLocalSearchParams<{ image?: string; top?: string; private?: string }>();
  const initial = image === '0' ? mockConversation : [...mockConversation, ...mockImageExchange];
  const chat = useMockChat(initial);

  return (
    <ChatScreen
      items={chat.items}
      typing={chat.typing}
      onSend={chat.send}
      onAttach={chat.attach}
      onBack={() => (router.canGoBack() ? router.back() : router.replace('/home'))}
      startAtTop={top === '1'}
      privateMode={priv === '1'}
    />
  );
}
