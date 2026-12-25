import {
  categoryTones,
  darkTheme,
  lightTheme,
  tokens,
} from "@utilora/design-tokens";
import { usePreferences } from "./preferences";

export type AppColors = typeof lightTheme | typeof darkTheme;

export function getAppTheme(dark: boolean) {
  return {
    dark,
    colors: (dark ? darkTheme : lightTheme) as AppColors,
    tones: categoryTones,
    radius: tokens.radius,
    touchTarget: tokens.touchTarget,
  };
}

export function useTheme() {
  const { dark } = usePreferences();
  return getAppTheme(dark);
}
