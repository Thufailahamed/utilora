/**
 * Canonical Utilora visual tokens.
 *
 * These values mirror the live neutral-ink + lime website theme. Mobile and
 * administrative surfaces consume the same palette so the product keeps one
 * visual identity across platforms.
 */
export const lightTheme = {
  background: "#f7f7f7",
  surface: "#ffffff",
  text: "#121212",
  muted: "#626260",
  border: "#e5e5e5",
  soft: "#eaeaea",
  accent: "#d3fa72",
  accentInk: "#1c2408",
  control: "#1d1d1d",
  controlText: "#ffffff",
  silver: "#e7e7e7",
  success: "#166534",
  warning: "#92400e",
  error: "#b91c1c",
  focus: "#648721",
} as const;

export const darkTheme = {
  background: "#181818",
  surface: "#252525",
  text: "#f4f4f0",
  muted: "#b1b1ae",
  border: "#41413f",
  soft: "#333332",
  accent: "#d3fa72",
  accentInk: "#1c2408",
  control: "#f3f3f0",
  controlText: "#1d1d1d",
  silver: "#262626",
  success: "#86efac",
  warning: "#fcd34d",
  error: "#ffaaaa",
  focus: "#d3fa72",
} as const;

export const categoryTones = {
  pdf: "#565866",
  image: "#ec4799",
  video: "#8656f5",
  audio: "#da4b7d",
  text: "#ff6937",
  files: "#0eac81",
  calculators: "#242424",
  converters: "#425bff",
  developer: "#8656f5",
  generators: "#bafa45",
  studio: "#8656f5",
  finance: "#0eac81",
  learn: "#425bff",
  games: "#ff6937",
  quizzes: "#ec4799",
  templates: "#06a8dc",
  explore: "#242424",
  career: "#425bff",
  daily: "#0eac81",
  wellness: "#da4b7d",
  agents: "#242424",
  api: "#425bff",
  developers: "#8656f5",
  workflows: "#0eac81",
  workspace: "#242424",
} as const;

export const tokens = {
  color: {
    primary: lightTheme.control,
    secondary: lightTheme.text,
    accent: lightTheme.accent,
    background: lightTheme.background,
    dark: darkTheme.background,
    surface: lightTheme.surface,
    text: lightTheme.text,
    muted: lightTheme.muted,
    border: lightTheme.border,
    soft: lightTheme.soft,
    control: lightTheme.control,
    controlText: lightTheme.controlText,
    success: lightTheme.success,
    warning: lightTheme.warning,
    error: lightTheme.error,
    focus: lightTheme.focus,
  },
  light: lightTheme,
  dark: darkTheme,
  categoryTones,
  spacing: [0, 4, 8, 12, 16, 24, 32, 48, 64],
  radius: { small: 8, medium: 12, large: 20, card: 22 },
  font: { body: "Geist", heading: "Geist" },
  breakpoints: { sm: 480, md: 760, lg: 1024, xl: 1280 },
  touchTarget: 44,
} as const;

export type UtiloraTheme = typeof lightTheme;
