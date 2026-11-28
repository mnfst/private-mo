import { Fragment, useCallback, useEffect, useRef, useState } from 'react';
import {
  KeyboardAvoidingView,
  NativeScrollEvent,
  NativeSyntheticEvent,
  Platform,
  ScrollView,
  ScrollViewInstance,
  StyleSheet,
  View,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { colors, motion, spacing } from '../../theme/tokens';
import { BotMessageGroup } from './BotMessageGroup';
import { CHAT_HEADER_HEIGHT, ChatHeader, ChatHeaderSegment } from './ChatHeader';
import { Composer } from './Composer';
import { DateSeparator } from './DateSeparator';
import { DisclaimerBanner } from './DisclaimerBanner';
import { ImageMessage } from './ImageMessage';
import { ReadReceipt } from './ReadReceipt';
import { ScrollToBottomButton } from './ScrollToBottomButton';
import { TypingIndicator } from './TypingIndicator';
import { ChatItem } from './types';
import { UserMessage } from './UserMessage';

type Props = {
  items: ChatItem[];
  typing?: boolean;
  onSend: (text: string) => void;
  onAttach?: () => void;
  onBack?: () => void;
  /** Start scrolled to the top instead of the newest message (screenshot parity). */
  startAtTop?: boolean;
  /** Sensitive conversation routed to the zero data retention model. */
  privateMode?: boolean;
};

function gapBefore(prev: ChatItem | undefined, item: ChatItem) {
  if (!prev || prev.kind === 'date' || item.kind === 'date') return 0;
  if (prev.kind === 'image' && item.kind === 'user') return spacing.bubbleGap;
  return spacing.groupGap;
}

export function ChatScreen({ items, typing, onSend, onAttach, onBack, startAtTop, privateMode }: Props) {
  const insets = useSafeAreaInsets();
  const scrollRef = useRef<ScrollViewInstance>(null);
  const atBottomRef = useRef(!startAtTop);
  const [atBottom, setAtBottom] = useState(!startAtTop);
  const [composerHeight, setComposerHeight] = useState(0);
  const [segment, setSegment] = useState<ChatHeaderSegment>('chat');

  const lastUserIndex = items.reduce((acc, it, i) => (it.kind === 'user' || it.kind === 'image' ? i : acc), -1);

  const scrollToBottom = useCallback((animated = true) => {
    scrollRef.current?.scrollToEnd({ animated });
  }, []);

  const onScroll = (e: NativeSyntheticEvent<NativeScrollEvent>) => {
    const { contentOffset, contentSize, layoutMeasurement } = e.nativeEvent;
    const bottom = contentSize.height - (contentOffset.y + layoutMeasurement.height) < motion.bottomThreshold;
    atBottomRef.current = bottom;
    setAtBottom(bottom);
  };

  const firstLayout = useRef(true);
  const follow = useCallback(() => {
    if (!atBottomRef.current) return;
    // Jump on first render, animate afterwards.
    scrollToBottom(!firstLayout.current);
  }, [scrollToBottom]);

  useEffect(() => {
    if (composerHeight === 0) return;
    if (atBottomRef.current) {
      requestAnimationFrame(() => {
        scrollToBottom(false);
        firstLayout.current = false;
      });
    } else {
      firstLayout.current = false;
    }
  }, [composerHeight, scrollToBottom]);

  return (
    <KeyboardAvoidingView style={styles.root} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
      <ScrollView
        ref={scrollRef}
        style={styles.list}
        contentContainerStyle={{
          paddingTop: insets.top + CHAT_HEADER_HEIGHT + spacing.headerToContent,
          paddingBottom: composerHeight + spacing.listBottomGap,
          paddingHorizontal: spacing.screenX,
        }}
        onScroll={onScroll}
        scrollEventThrottle={32}
        onContentSizeChange={follow}
        keyboardDismissMode="interactive"
        showsVerticalScrollIndicator={false}
      >
        <DisclaimerBanner />
        {items.map((item, i) => {
          const marginTop = gapBefore(items[i - 1], item);
          return (
            <Fragment key={item.id}>
              <View style={{ marginTop }}>
                {item.kind === 'date' && <DateSeparator label={item.label} />}
                {item.kind === 'bot' && (
                  <BotMessageGroup bubbles={item.bubbles} animate={item.animate} onBubbleShown={follow} />
                )}
                {item.kind === 'user' && <UserMessage text={item.text} />}
                {item.kind === 'image' && <ImageMessage source={item.source} width={item.width} height={item.height} />}
              </View>
              {i === lastUserIndex && (item.kind === 'user' || item.kind === 'image') && (
                <ReadReceipt status={item.status} />
              )}
            </Fragment>
          );
        })}
        {typing && (
          <View style={{ marginTop: spacing.groupGap }}>
            <TypingIndicator />
          </View>
        )}
      </ScrollView>

      <ChatHeader mascotMode={privateMode ? 'private' : 'default'} activeSegment={segment} onSegmentChange={setSegment} onBack={onBack} />

      <View
        style={[styles.scrollButton, { bottom: composerHeight + spacing.scrollButtonAboveComposer }]}
        pointerEvents="box-none"
      >
        <ScrollToBottomButton visible={!atBottom} onPress={() => scrollToBottom()} />
      </View>

      <View style={styles.composer} onLayout={(e) => setComposerHeight(e.nativeEvent.layout.height)}>
        <Composer
          onSend={(text) => {
            atBottomRef.current = true;
            onSend(text);
          }}
          onAttach={() => {
            atBottomRef.current = true;
            onAttach?.();
          }}
        />
      </View>
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: colors.chatBg },
  list: { flex: 1 },
  scrollButton: { position: 'absolute', right: spacing.lg },
  composer: { position: 'absolute', left: 0, right: 0, bottom: 0 },
});
