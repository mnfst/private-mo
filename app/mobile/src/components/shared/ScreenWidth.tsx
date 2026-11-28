import { createContext, ReactNode, useContext } from 'react';
import { useWindowDimensions } from 'react-native';

const ScreenWidthContext = createContext<number | null>(null);

/** Lets a preview frame (storybook, device frame on web) pin the screen width. */
export function ScreenWidthProvider({ width, children }: { width: number; children: ReactNode }) {
  return <ScreenWidthContext.Provider value={width}>{children}</ScreenWidthContext.Provider>;
}

export function useScreenWidth() {
  const pinned = useContext(ScreenWidthContext);
  const { width } = useWindowDimensions();
  return pinned ?? width;
}
