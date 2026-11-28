# Private Mo design system

The chat and home UI follow the Alan health assistant screens, with our mascot Mo. The reference viewport is 440pt wide (iPhone Pro Max), and every screen also works at 375pt.

## Rules

1. Every color, size, radius, spacing, font, shadow and duration comes from `src/theme/tokens.ts`. Components never hardcode a value; add a token first.
2. Shapes are soft and round. Bubbles have no tail, no border and no shadow.
3. Greys are lilac-tinted, never neutral.
4. One saturated violet, `colors.primary` (#5C59F3), marks everything interactive: links, the + button, the mic, the active tab.
5. The soft shadow (`shadows.floating`, 0 2px 10px rgba(40,40,48,0.06)) is only for floating buttons.
6. Text uses Alan Sans (SIL OFL) from `@expo-google-fonts/alan-sans`, loaded in `src/app/_layout.tsx`. Use a `typography.*` style, never a raw `fontFamily`.

## Tokens

`src/theme/tokens.ts` exports `colors`, `radius`, `spacing`, `sizes`, `stroke`, `tracking`, `fonts`, `typography`, `shadows`, `motion`, `blur`, `opacity` and `referenceDevice`.

Main values:

| Token | Value |
|---|---|
| `colors.primary` / `primaryDark` | #5C59F3 / #2F33A8 (user bubble) |
| `colors.textStrong` | #28282F (bot messages, titles) |
| `colors.chatBg` | #F5F8FE |
| `colors.surfaceTint` | #ECF1FC (disclaimer, active segment) |
| `radius.bubble` / `bubbleUser` | 16 / 22 |
| `radius.banner` / `card` | 24 |
| `spacing.screenX` | 16 |
| `spacing.bubbleGap` / `groupGap` | 5 inside one bot answer / 10 between groups |
| `sizes.bubbleMaxRatio` | 0.835 of the screen width |
| `typography.message` | 17/24 regular |

### Measured on the references

I measured the reference captures at 3x and kept the measured value where it differs from the original brief:

| Token | Brief | Measured and used |
|---|---|---|
| `spacing.bubbleGap` | 10 | 5 inside one bot answer (10 stays between groups) |
| `sizes.floatingButton` | 36 | 38 |
| `sizes.headerPillWidth` × `headerPillHeight` | 88 × 45 | 96 × 50 |
| `sizes.mascotFab` | 58 | 62 |
| `sizes.cardHeight` | 68 | 70 |
| `typography.cardTitle` | 19 semibold | 17 semibold |
| `typography.heroTitle` | 28 bold | 25 bold |
| `typography.tabLabel` | 12 | 11 |
| `tracking.ratio` | none | -0.028 em on every style |

iOS renders Alan Sans about 6% tighter than its default metrics. `tracking.ratio` applies that tightening to every text style so lines wrap where they wrap on the reference.

## Mascot

`MascotAvatar` is the only component that renders Mo.

```tsx
<MascotAvatar size={44} />                          // round head, default mode
<MascotAvatar size={44} mode="private" />           // round head, private mode
<MascotAvatar size={180} variant="full" />          // full body (home hero)
```

`mode="private"` marks a conversation routed to the zero data retention model. `ChatScreen` takes `privateMode` and passes it to the header avatar. Artwork lives in `assets/mascot/` (`mo-default*.png`, `mo-private*.png`): the `-head` files are 240px crops for round avatars, and the others are 600px full-body renders.

## Components

One component per file.

Chat (`src/components/chat/`):

| Component | Notes |
|---|---|
| `ChatHeader` | Floating back button, mascot/profile segment pill and search icon over a top fade. No solid bar. |
| `BackButton`, `ScrollToBottomButton` | 38pt white rounded squares built on `FloatingIconButton`. The scroll button only shows when the list is away from the newest message. |
| `DisclaimerBanner` | Uses `MASCOT_NAME` from `src/config.ts`, ends with a "Learn more" link. |
| `DateSeparator` | Centered label with a full-bleed `WavyLine` on each side. |
| `BotMessageGroup` | One bot answer as several short bubbles. Supports `**bold**` and `[label](url)` through `RichText`. `animate` reveals bubbles 400ms apart with a fade and 4pt slide. |
| `BotBubble`, `UserMessage` | Left white bubble / right primary-dark bubble, max 83.5% of the screen. |
| `ReadReceipt` | `sent` (one check) or `read` (two checks). `ChatScreen` renders it under the last user message only. |
| `ImageMessage` | Right aligned, radius 16, max 240pt, no bubble. Tap opens it full screen. A caption is a separate `UserMessage`. |
| `TypingIndicator` | White bubble with three pulsing dots. |
| `Composer` | + button (image picker), pill field that grows to 5 lines, mic that becomes a send button when the field has text. Enter sends on the web. |
| `ChatScreen` | Composes the above: auto-scroll to the newest message, keyboard avoidance on iOS, scroll button above the composer. |

Home (`src/components/home/`):

| Component | Notes |
|---|---|
| `HomeTopBar` | Initials avatar, translucent search pill, points and chat buttons. |
| `HeroProgress` | Half-arc gauge with Mo standing on a white hill, then the points title and subtitle. `progress` is 0 to 1. |
| `InfoBanner` | Info icon, bold title, primary link, close button. |
| `ChallengeCard` + `ChallengeIllustration` | 70pt card with a 48pt illustration slot, title, reward and coin, chevron. The illustrations are placeholders until we have artwork. |
| `SeeAllLink` | Primary circle with a white +, aligned on the card illustrations. |
| `SectionTitle`, `SegmentedFilter`, `RankCard` | Section header, period filter (active = surface-tint pill), community rank card. |
| `BottomTabBar` | Frosted floating pill (expo-blur) with 4 tabs and a separate mascot circle that opens the chat. |

Shared (`src/components/shared/`): `MascotAvatar`, `CoinIcon`, `RichText`, `PressableScale` (shared pressed state), `ScreenWidth` (lets a preview frame pin the screen width) and `DevicePreview` (web-only 440pt frame).

## Accessibility

| Pair | Contrast |
|---|---|
| `textStrong` on `bubbleBot` | 14.6:1 |
| `textOnPrimary` on `bubbleUser` | 9.7:1 |
| `textOnPrimary` on `primary` | 5.0:1 |
| `textMuted` on `chatBg` | 5.3:1 |
| `primary` on `surfaceTint` (13pt "Learn more") | 4.4:1, just under AA for small text |
| `textPlaceholder` on `chatBg` | 2.4:1, placeholder and date label only |

Interactive elements carry an `accessibilityRole` and an `accessibilityLabel`.

## Web app (`app/web`)

The Vue web chat uses the same tokens, written as Tailwind v4 theme variables in `app/web/src/style.css`. Components use the token utilities only (`bg-bubble-user`, `rounded-bubble`, `px-screen`, `text-message`) and never the Tailwind palette or raw values.

- Private mode keeps its switch to a dark theme: `.dark` redefines the same color tokens with a night palette, and the header shows the private mascot.
- A bot answer splits into one bubble per top-level markdown block (paragraph, list, code block). A new answer reveals its bubbles 400ms apart, and a reloaded chat shows them at once.
- Copy, regenerate and version arrows show on hover on desktop. On a touch screen they show under the latest answer only.
- The header's left button opens the chat list drawer below 768px. The second pill segment starts a new chat.
- The web composer has no + or mic button because the API takes text only. The send button stays visible and turns into a stop button while Mo answers.

## Adding a component

1. Add any new value to `tokens.ts`.
2. Create one file in `src/components/<area>/`.
3. Add it with its states to `src/app/storybook.tsx`.
4. Compare it at 440pt with `?device=1` against the reference before you merge.
