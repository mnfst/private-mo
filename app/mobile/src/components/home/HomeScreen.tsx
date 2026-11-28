import { useState } from 'react';
import { Animated, StyleSheet, View } from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { colors, sizes, spacing } from '../../theme/tokens';
import { mockBanner, mockChallenges, mockHero, mockRank, mockTabs, mockUser, Period, periods } from '../../mocks/home';
import { BottomTabBar } from './BottomTabBar';
import { ChallengeCard } from './ChallengeCard';
import { ChallengeIllustration } from './ChallengeIllustration';
import { HeroProgress } from './HeroProgress';
import { HomeTopBar } from './HomeTopBar';
import { InfoBanner } from './InfoBanner';
import { RankCard } from './RankCard';
import { SectionTitle } from './SectionTitle';
import { SeeAllLink } from './SeeAllLink';
import { SegmentedFilter } from './SegmentedFilter';

type Props = { onOpenChat: () => void };

export function HomeScreen({ onOpenChat }: Props) {
  const insets = useSafeAreaInsets();
  const [scrollY] = useState(() => new Animated.Value(0));
  const [tab, setTab] = useState('today');
  const [period, setPeriod] = useState<Period>('This week');
  const [bannerVisible, setBannerVisible] = useState(true);
  const topBarHeight = insets.top + spacing.xs + sizes.topBarItem + spacing.md;

  return (
    <View style={styles.root}>
      <Animated.ScrollView
        onScroll={Animated.event([{ nativeEvent: { contentOffset: { y: scrollY } } }], { useNativeDriver: true })}
        scrollEventThrottle={16}
        showsVerticalScrollIndicator={false}
        contentContainerStyle={{ paddingTop: topBarHeight - spacing.md, paddingBottom: spacing.homeBottomPad }}
      >
        <LinearGradient
          colors={[colors.homeHeaderTop, colors.homeHeaderBottom]}
          style={[styles.heroGradient, { height: topBarHeight + sizes.heroArc }]}
        />
        <HeroProgress points={mockHero.points} progress={mockHero.progress} subtitle={mockHero.subtitle} />
        <View style={styles.content}>
          {bannerVisible && (
            <InfoBanner title={mockBanner.title} linkLabel={mockBanner.linkLabel} onClose={() => setBannerVisible(false)} />
          )}
          {mockChallenges.map((c) => (
            <ChallengeCard key={c.id} title={c.title} reward={c.reward} illustration={<ChallengeIllustration Icon={c.Icon} warm={c.warm} />} />
          ))}
          <SeeAllLink label="See all challenges" />
          <View>
            <SectionTitle>Private Mo community</SectionTitle>
            <SegmentedFilter options={periods} value={period} onChange={setPeriod} />
            <RankCard {...mockRank} />
          </View>
        </View>
      </Animated.ScrollView>

      <View style={[styles.topBar, { paddingTop: insets.top + spacing.xs, height: topBarHeight }]}>
        <Animated.View
          pointerEvents="none"
          style={[
            StyleSheet.absoluteFill,
            { backgroundColor: colors.homeHeaderTop, opacity: scrollY.interpolate({ inputRange: [0, sizes.heroArc / 2], outputRange: [0, 1], extrapolate: 'clamp' }) },
          ]}
        />
        <HomeTopBar initials={mockUser.initials} onChat={onOpenChat} />
      </View>

      <BottomTabBar tabs={mockTabs} active={tab} onChange={setTab} onMascotPress={onOpenChat} />
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: colors.pageBg },
  heroGradient: { position: 'absolute', top: 0, left: 0, right: 0 },
  content: { paddingHorizontal: spacing.screenX, gap: spacing.cardGap },
  topBar: { position: 'absolute', top: 0, left: 0, right: 0 },
});
