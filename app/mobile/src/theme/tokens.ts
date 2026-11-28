/**
 * Private Mo design tokens.
 * Every color, size, radius, font and shadow used by the UI lives here.
 * Values are in points (1pt = 1 RN unit). Reference viewport: 440pt wide.
 */
import { Platform, TextStyle, ViewStyle } from 'react-native';

export const colors = {
  primary: '#5C59F3',
  primaryDark: '#2F33A8',

  textStrong: '#28282F',
  textDefault: '#464753',
  textMuted: '#656777',
  textSubtle: '#767786',
  textPlaceholder: '#9DA3BA',
  textOnPrimary: '#FFFFFF',
  iconGrey: '#82879C',

  chatBg: '#F5F8FE',
  chatBgTransparent: 'rgba(245,248,254,0)',
  surfaceTint: '#ECF1FC',
  divider: '#DAE2F4',

  bubbleBot: '#FFFFFF',
  bubbleUser: '#2F33A8',

  fieldBg: '#FFFFFF',
  fieldBorder: '#DDE3F3',

  pageBg: '#FFFFFF',
  homeHeaderTop: '#FAE2C8',
  homeHeaderBottom: '#FDF6ED',
  homeArcTrack: '#FAE5CE',
  homeArcProgress: '#F09864',
  avatarInitialsBg: '#F09864',
  searchPillBg: 'rgba(255,255,255,0.45)',
  searchPillBorder: 'rgba(255,255,255,0.7)',
  topBarButtonBg: 'rgba(255,255,255,0.55)',

  cardBg: '#FAFCFF',
  cardBorder: '#E6EBF7',
  bannerBg: '#F5F8FD',

  tabBarBg: 'rgba(255,255,255,0.72)',
  tabBarBorder: 'rgba(255,255,255,0.9)',
  tabActiveBg: '#E9E9EA',
  tabInactive: '#0F0F0F',

  composerTop: 'rgba(255,255,255,0)',
  composerHint: 'rgba(247,240,248,0.9)',
  composerHintClear: 'rgba(247,240,248,0)',
  composerBottom: '#E5EEFE',

  coinLight: '#8D8BFF',
  coinDark: '#3A37C9',
  coinLeaf: '#3FA45B',

  mascotBg: '#E4E3FD',
  illustrationBg: '#EEF2FC',
  illustrationAccent: '#7FA3E0',
  illustrationWarm: '#F09864',
  rankTrack: '#E6EBF7',

  shadow: '#282830',
  overlay: 'rgba(15,15,20,0.92)',
  devBackdrop: '#E3E6EE',
  devSectionLabel: '#9DA3BA',
} as const;

export const radius = {
  bubble: 16,
  bubbleUser: 22,
  banner: 24,
  card: 24,
  field: 23,
  iconButton: 12,
  avatar: 14,
  image: 16,
  pill: 999,
} as const;

export const spacing = {
  xxs: 2,
  xs: 4,
  sm: 6,
  md: 8,
  lg: 12,
  xl: 16,
  xxl: 24,
  xxxl: 32,

  screenX: 16,
  bubblePadY: 12,
  bubblePadX: 12,
  /** Gap between bubbles inside one bot answer (measured on reference). */
  bubbleGap: 5,
  /** Gap between two message groups (bot answer, user message). */
  groupGap: 10,
  cardGap: 14,
  bannerPadY: 14,
  infoBannerPadY: 13,
  bannerPadX: 16,
  headerTop: 4,
  headerToContent: 18,
  dateTop: 14,
  dateBottom: 18,
  dateLabelGap: 12,
  readReceiptTop: 6,
  scrollButtonAboveComposer: 32,
  listBottomGap: 32,
  sectionTop: 45,
  sectionTitleBottom: 8,
  topBarGap: 8,
  heroArcTop: 42,
  heroTitleTop: 8,
  heroSubtitleTop: 8,
  heroBottom: 21,
  bannerIconLeft: 18,
  bannerIconGap: 16,
  bannerCloseRight: 18,
  cardPadLeft: 12,
  cardPadRight: 15,
  cardIllustrationGap: 10,
  rewardCoinGap: 6,
  coinChevronGap: 10,
  seeAllTop: 6,
  filterPadX: 16,
  tabBarPad: 5,
  tabBarBottom: 21,
  tabBarFabGap: 10,
  rankCardPad: 16,
  rankTrackTop: 10,
  rankLabelsTop: 2,
  rankCardTop: 14,
  homeBottomPad: 120,
} as const;

export const sizes = {
  /** Max width of a bubble as a fraction of the screen width. */
  bubbleMaxRatio: 0.835,
  imageMaxWidth: 240,

  floatingButton: 38,
  headerRow: 50,
  headerPillWidth: 96,
  headerPillHeight: 50,
  headerPillInset: 3,
  headerSegmentIcon: 24,
  headerIcon: 24,
  icon: 22,
  iconSm: 16,
  iconXs: 14,

  composerField: 46,
  composerButton: 40,
  composerIcon: 28,
  sendButton: 34,
  composerMaxLines: 5,

  typingDot: 7,

  topBarItem: 40,
  heroArc: 240,
  heroArcStroke: 18,
  heroMascot: 180,
  heroHill: 120,
  heroHillCurve: 14,
  /** Share of the mascot artwork that sits above the hill line. */
  heroMascotAboveHill: 0.63,
  chevronSm: 16,
  tabActiveWidth: 90,
  rankTrack: 8,
  rankRunner: 28,
  infoIcon: 34,
  cardHeight: 70,
  cardIllustration: 48,
  coin: 15,
  seeAllCircle: 26,
  filterHeight: 36,
  tabBarHeight: 62,
  tabActiveHeight: 52,
  tabIcon: 24,
  mascotFab: 62,
  closeIcon: 20,
  waveHeight: 6,
  wavePeriod: 10,
  waveAmplitude: 1.6,
  hairline: 1,
} as const;

/** Icon stroke widths (lucide icons). */
export const stroke = {
  thin: 1.8,
  regular: 2.2,
  bold: 2.6,
  heavy: 3,
} as const;

/** Tracking measured on the reference (iOS renders Alan Sans tighter than its default). */
export const tracking = {
  /** Letter spacing as a fraction of the font size. */
  ratio: -0.028,
} as const;

const tracked = (fontSize: number) => Math.round(fontSize * tracking.ratio * 100) / 100;

export const fonts = {
  regular: 'AlanSans_400Regular',
  medium: 'AlanSans_500Medium',
  semibold: 'AlanSans_600SemiBold',
  bold: 'AlanSans_700Bold',
} as const;

export const typography = {
  message: { fontFamily: fonts.regular, fontSize: 17, lineHeight: 24, letterSpacing: tracked(17) },
  messageBold: { fontFamily: fonts.bold, fontSize: 17, lineHeight: 24, letterSpacing: tracked(17) },
  meta: { fontFamily: fonts.regular, fontSize: 13, lineHeight: 18, letterSpacing: tracked(13) },
  metaLink: { fontFamily: fonts.semibold, fontSize: 13, lineHeight: 18, letterSpacing: tracked(13) },
  body: { fontFamily: fonts.regular, fontSize: 17, lineHeight: 22, letterSpacing: tracked(17) },
  bodyStrong: { fontFamily: fonts.semibold, fontSize: 17, lineHeight: 22, letterSpacing: tracked(17) },
  cardTitle: { fontFamily: fonts.semibold, fontSize: 17, lineHeight: 22, letterSpacing: tracked(17) },
  link: { fontFamily: fonts.medium, fontSize: 17, lineHeight: 22, letterSpacing: tracked(17) },
  reward: { fontFamily: fonts.regular, fontSize: 17, lineHeight: 22, letterSpacing: tracked(17) },
  heroTitle: { fontFamily: fonts.bold, fontSize: 25, lineHeight: 34, letterSpacing: tracked(25) },
  sectionTitle: { fontFamily: fonts.bold, fontSize: 22, lineHeight: 28, letterSpacing: tracked(22) },
  tabLabel: { fontFamily: fonts.medium, fontSize: 11, lineHeight: 14, letterSpacing: tracked(11) },
  initials: { fontFamily: fonts.bold, fontSize: 15, lineHeight: 18, letterSpacing: tracked(15) },
  filter: { fontFamily: fonts.regular, fontSize: 15, lineHeight: 20, letterSpacing: tracked(15) },
} satisfies Record<string, TextStyle>;

export const shadows = {
  /** Very soft, only on floating buttons. 0 2px 10px rgba(40,40,48,0.06) */
  floating: Platform.select<ViewStyle>({
    web: { boxShadow: '0px 2px 10px rgba(40,40,48,0.06)' } as ViewStyle,
    default: {
      shadowColor: colors.shadow,
      shadowOffset: { width: 0, height: 2 },
      shadowOpacity: 0.06,
      shadowRadius: 10,
      elevation: 2,
    },
  }),
  /** Raised active segment in the header pill. */
  raised: Platform.select<ViewStyle>({
    web: { boxShadow: '0px 2px 8px rgba(40,40,48,0.12)' } as ViewStyle,
    default: {
      shadowColor: colors.shadow,
      shadowOffset: { width: 0, height: 2 },
      shadowOpacity: 0.12,
      shadowRadius: 8,
      elevation: 3,
    },
  }),
} as const;

export const motion = {
  revealStagger: 400,
  revealDuration: 260,
  revealSlide: 4,
  typingDotDuration: 360,
  typingDelay: 900,
  readDelay: 600,
  fade: 180,
  /** Distance from the bottom under which the list counts as "at the bottom". */
  bottomThreshold: 48,
} as const;

/** Reference device (iPhone Pro Max) used by the web preview frame. */
export const referenceDevice = {
  width: 440,
  height: 956,
  insetTop: 62,
  insetBottom: 34,
} as const;

export const blur = {
  tabBar: 30,
} as const;

export const opacity = {
  pressed: 0.6,
  typingDotMin: 0.3,
} as const;

export const tokens = { colors, radius, spacing, sizes, stroke, tracking, fonts, typography, shadows, motion, blur, opacity };
export default tokens;
