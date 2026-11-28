import { ReactNode, useState } from 'react';
import { ScrollView, StyleSheet, Text, View } from 'react-native';
import { Footprints } from 'lucide-react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { BackButton } from '../components/chat/BackButton';
import { BotMessageGroup } from '../components/chat/BotMessageGroup';
import { ChatHeader } from '../components/chat/ChatHeader';
import { Composer } from '../components/chat/Composer';
import { DateSeparator } from '../components/chat/DateSeparator';
import { DisclaimerBanner } from '../components/chat/DisclaimerBanner';
import { ImageMessage } from '../components/chat/ImageMessage';
import { ReadReceipt } from '../components/chat/ReadReceipt';
import { ScrollToBottomButton } from '../components/chat/ScrollToBottomButton';
import { TypingIndicator } from '../components/chat/TypingIndicator';
import { UserMessage } from '../components/chat/UserMessage';
import { BottomTabBar } from '../components/home/BottomTabBar';
import { ChallengeCard } from '../components/home/ChallengeCard';
import { ChallengeIllustration } from '../components/home/ChallengeIllustration';
import { HeroProgress } from '../components/home/HeroProgress';
import { HomeTopBar } from '../components/home/HomeTopBar';
import { InfoBanner } from '../components/home/InfoBanner';
import { RankCard } from '../components/home/RankCard';
import { SectionTitle } from '../components/home/SectionTitle';
import { SeeAllLink } from '../components/home/SeeAllLink';
import { SegmentedFilter } from '../components/home/SegmentedFilter';
import { MascotAvatar } from '../components/shared/MascotAvatar';
import { demoPhoto } from '../mocks/chat';
import { mockRank, mockTabs, Period, periods } from '../mocks/home';
import { colors, radius, sizes, spacing, typography } from '../theme/tokens';

function Section({ title, children, bg = colors.chatBg }: { title: string; children: ReactNode; bg?: string }) {
  return (
    <View style={[styles.section, { backgroundColor: bg }]}>
      <Text style={styles.sectionLabel}>{title}</Text>
      <View style={styles.sectionBody}>{children}</View>
    </View>
  );
}

function Swatch({ name, value }: { name: string; value: string }) {
  return (
    <View style={styles.swatch}>
      <View style={[styles.swatchColor, { backgroundColor: value }]} />
      <Text style={styles.swatchText}>{name}</Text>
    </View>
  );
}

/** Dev route: every component and its states. */
export default function Storybook() {
  const insets = useSafeAreaInsets();
  const [period, setPeriod] = useState<Period>('This week');
  const [tab, setTab] = useState('today');

  return (
    <ScrollView style={{ backgroundColor: colors.pageBg }} contentContainerStyle={{ paddingTop: insets.top, paddingBottom: insets.bottom + spacing.homeBottomPad }}>
      <Section title="Colors" bg={colors.pageBg}>
        <View style={styles.swatches}>
          {Object.entries(colors)
            .filter(([k]) => !k.startsWith('dev'))
            .map(([k, v]) => (
              <Swatch key={k} name={k} value={v} />
            ))}
        </View>
      </Section>

      <Section title="Typography" bg={colors.pageBg}>
        {Object.entries(typography).map(([k, v]) => (
          <Text key={k} style={[v, { color: colors.textStrong }]}>
            {k} {v.fontSize}/{v.lineHeight}
          </Text>
        ))}
      </Section>

      <Section title="MascotAvatar">
        <View style={styles.row}>
          <MascotAvatar size={sizes.mascotFab} />
          <MascotAvatar size={sizes.mascotFab} mode="private" />
          <MascotAvatar size={sizes.heroMascot / 1.5} variant="full" />
          <MascotAvatar size={sizes.heroMascot / 1.5} variant="full" mode="private" />
        </View>
      </Section>

      <Section title="ChatHeader (chat · profile · private mode)">
        <View style={styles.headerSlot}>
          <ChatHeader activeSegment="chat" />
        </View>
        <View style={styles.headerSlot}>
          <ChatHeader activeSegment="profile" />
        </View>
        <View style={styles.headerSlot}>
          <ChatHeader activeSegment="chat" mascotMode="private" />
        </View>
      </Section>

      <Section title="BackButton · ScrollToBottomButton">
        <View style={styles.row}>
          <BackButton />
          <ScrollToBottomButton visible onPress={() => {}} />
        </View>
      </Section>

      <Section title="DisclaimerBanner">
        <DisclaimerBanner />
      </Section>

      <Section title="DateSeparator">
        <DateSeparator label="Today at 11:36 AM" />
      </Section>

      <Section title="BotMessageGroup (static · markdown)">
        <BotMessageGroup
          bubbles={[
            'Short answer.',
            'A bubble can hold **bold text** and a [link to settings](https://example.com).',
            'Long bubbles wrap at 83% of the screen width so the right side always breathes, as in the reference.',
          ]}
        />
      </Section>

      <Section title="BotMessageGroup (animated reveal, remount to replay)">
        <BotMessageGroup animate bubbles={['First idea.', 'Second idea, 400ms later.', 'Third one.']} />
      </Section>

      <Section title="TypingIndicator">
        <TypingIndicator />
      </Section>

      <Section title="UserMessage · ReadReceipt (sent / read)">
        <UserMessage text="Is my data private?" />
        <ReadReceipt status="sent" />
        <View style={{ height: spacing.groupGap }} />
        <UserMessage text="Mais si je te dis des états de santé du coup tu le sais" />
        <ReadReceipt status="read" />
      </Section>

      <Section title="ImageMessage (+ caption)">
        <ImageMessage source={demoPhoto} width={720} height={960} />
        <View style={{ height: spacing.bubbleGap }} />
        <UserMessage text="Caption goes in its own bubble" />
      </Section>

      <Section title="Composer (type to swap mic → send)">
        <View style={styles.composerSlot}>
          <Composer onSend={() => {}} />
        </View>
      </Section>

      <Section title="HomeTopBar" bg={colors.homeHeaderTop}>
        <View style={{ marginHorizontal: -spacing.screenX }}>
          <HomeTopBar initials="SC" />
        </View>
      </Section>

      <Section title="HeroProgress (0 · 60%)" bg={colors.homeHeaderBottom}>
        <View style={{ marginHorizontal: -spacing.screenX }}>
          <HeroProgress points={50} progress={0} subtitle="Ready to take on a challenge?" />
          <HeroProgress points={120} progress={0.6} subtitle="Keep going!" />
        </View>
      </Section>

      <Section title="InfoBanner" bg={colors.pageBg}>
        <InfoBanner title="We lost track of your steps…" linkLabel="Restore access" />
      </Section>

      <Section title="ChallengeCard · SeeAllLink" bg={colors.pageBg}>
        <View style={{ gap: spacing.cardGap }}>
          <ChallengeCard title="Go for a walk" reward="10 - 100" illustration={<ChallengeIllustration Icon={Footprints} />} />
          <ChallengeCard title="A very long challenge title that truncates" reward="50" illustration={<ChallengeIllustration Icon={Footprints} warm />} />
        </View>
        <SeeAllLink label="See all challenges" />
      </Section>

      <Section title="SectionTitle · SegmentedFilter · RankCard" bg={colors.pageBg}>
        <SectionTitle>Private Mo community</SectionTitle>
        <SegmentedFilter options={periods} value={period} onChange={setPeriod} />
        <RankCard {...mockRank} progress={0.4} />
      </Section>

      <Section title="BottomTabBar" bg={colors.cardBg}>
        <View style={styles.tabSlot}>
          <BottomTabBar tabs={mockTabs} active={tab} onChange={setTab} onMascotPress={() => {}} />
        </View>
      </Section>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  section: { paddingVertical: spacing.xl, paddingHorizontal: spacing.screenX, borderBottomWidth: sizes.hairline, borderBottomColor: colors.cardBorder },
  sectionLabel: { ...typography.meta, color: colors.devSectionLabel, marginBottom: spacing.lg, textTransform: 'uppercase' },
  sectionBody: { gap: spacing.xs },
  row: { flexDirection: 'row', alignItems: 'center', gap: spacing.xl },
  swatches: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.md },
  swatch: { width: '30%', flexDirection: 'row', alignItems: 'center', gap: spacing.sm },
  swatchColor: { width: sizes.icon, height: sizes.icon, borderRadius: radius.iconButton / 2, borderWidth: sizes.hairline, borderColor: colors.cardBorder },
  swatchText: { ...typography.meta, color: colors.textDefault, flexShrink: 1 },
  headerSlot: { height: sizes.headerRow + spacing.xl, marginHorizontal: -spacing.screenX },
  composerSlot: { marginHorizontal: -spacing.screenX },
  tabSlot: { height: sizes.tabBarHeight + spacing.tabBarBottom, marginHorizontal: -spacing.screenX },
});
