# Private Mo mobile app

Expo SDK 58 app (React Native, Expo Router, TypeScript). It runs on iOS, Android and the web.

## Run

```bash
cd app/mobile
npm install
npm run web        # http://localhost:8081
npm run ios        # or android
```

Typecheck and lint before you push:

```bash
npx tsc --noEmit
npx expo lint
```

## Routes

| Route | What it shows |
|---|---|
| `/home` | Demo home screen with mock data |
| `/chat` | Demo chat with the reference conversation, an image message, and a live mock reply when you send a message |
| `/storybook` | Every design system component and its states |

`/chat` accepts query parameters: `?private=1` shows the private-mode mascot, `?image=0` hides the image example, and `?top=1` opens the conversation at the top.

On the web, a window wider than 500px renders the app inside a 440pt iPhone Pro Max frame. Add `?device=1` to fake the iPhone safe areas (62pt top, 34pt bottom), which lines screenshots up with the reference captures.

The design system is documented in [DESIGN_SYSTEM.md](./DESIGN_SYSTEM.md).
