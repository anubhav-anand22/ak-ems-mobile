import { ColorSchemeName } from "react-native";
import { MD3DarkTheme, MD3LightTheme, MD3Theme } from "react-native-paper";

export type AppThemeKey = "indigo" | "emerald" | "crimson" | "amber" | "slate";

export type CustomPaperTheme = MD3Theme & {
  colors: MD3Theme["colors"] & {
    customSuccess: string;
    customOnSuccess: string;
    customSuccessContainer: string;
    customOnSuccessContainer: string;
    customError: string;
    customOnError: string;
    customErrorContainer: string;
    customOnErrorContainer: string;
  };
};

interface PaletteSpec {
  background: string;
  surface: string;
  surfaceVariant: string;
  outline: string;
  outlineVariant: string;
  onSurface: string;
  onSurfaceVariant: string;
  primary: string;
  onPrimary: string;
  primaryContainer: string;
  onPrimaryContainer: string;
  customSuccess: string;
  customOnSuccess: string;
  customSuccessContainer: string;
  customOnSuccessContainer: string;
  customError: string;
  customOnError: string;
  customErrorContainer: string;
  customOnErrorContainer: string;
}

export interface AppThemeDefinition {
  key: AppThemeKey;
  name: string;
  swatch: [string, string];
  widgetThemeIndex: number;
  light: PaletteSpec;
  dark: PaletteSpec;
}

export const APP_THEMES: Record<AppThemeKey, AppThemeDefinition> = {
  indigo: {
    key: "indigo",
    name: "Horizon Indigo",
    swatch: ["#5B4CE2", "#E8E3FA"],
    widgetThemeIndex: 7,
    light: {
      background: "#FAF8F5",
      surface: "#FFFFFF",
      surfaceVariant: "#F2EFE9",
      outline: "#D5CFC4",
      outlineVariant: "#E6E0D6",
      onSurface: "#1F1D2B",
      onSurfaceVariant: "#615D73",
      primary: "#5B4CE2",
      onPrimary: "#FFFFFF",
      primaryContainer: "#E8E3FA",
      onPrimaryContainer: "#2F237A",
      customSuccess: "#18794E",
      customOnSuccess: "#FFFFFF",
      customSuccessContainer: "#DCF3E7",
      customOnSuccessContainer: "#0F4D31",
      customError: "#C62828",
      customOnError: "#FFFFFF",
      customErrorContainer: "#FCE4E4",
      customOnErrorContainer: "#7F1D1D",
    },
    dark: {
      background: "#14131A",
      surface: "#1D1B26",
      surfaceVariant: "#272433",
      outline: "#46415C",
      outlineVariant: "#343045",
      onSurface: "#F5F3FA",
      onSurfaceVariant: "#B0ABC4",
      primary: "#B8AEFF",
      onPrimary: "#14131A",
      primaryContainer: "#342E4F",
      onPrimaryContainer: "#EDE9FE",
      customSuccess: "#6EE7B7",
      customOnSuccess: "#063B25",
      customSuccessContainer: "#154030",
      customOnSuccessContainer: "#D1FAE5",
      customError: "#FCA5A5",
      customOnError: "#450A0A",
      customErrorContainer: "#4B2226",
      customOnErrorContainer: "#FEE2E2",
    },
  },
  emerald: {
    key: "emerald",
    name: "Emerald Sage",
    swatch: ["#18794E", "#DCF3E7"],
    widgetThemeIndex: 2,
    light: {
      background: "#F6FAF8",
      surface: "#FFFFFF",
      surfaceVariant: "#EBF3EE",
      outline: "#C6D9CE",
      outlineVariant: "#D6E5DC",
      onSurface: "#14241C",
      onSurfaceVariant: "#4F665B",
      primary: "#18794E",
      onPrimary: "#FFFFFF",
      primaryContainer: "#DCF3E7",
      onPrimaryContainer: "#0F4D31",
      customSuccess: "#15803D",
      customOnSuccess: "#FFFFFF",
      customSuccessContainer: "#DCFCE7",
      customOnSuccessContainer: "#14532D",
      customError: "#B91C1C",
      customOnError: "#FFFFFF",
      customErrorContainer: "#FEE2E2",
      customOnErrorContainer: "#7F1D1D",
    },
    dark: {
      background: "#101814",
      surface: "#17221D",
      surfaceVariant: "#202E27",
      outline: "#3B5246",
      outlineVariant: "#2C3E35",
      onSurface: "#EFF7F3",
      onSurfaceVariant: "#9DB8AA",
      primary: "#6EE7B7",
      onPrimary: "#0C1F16",
      primaryContainer: "#1E3D2F",
      onPrimaryContainer: "#D1FAE5",
      customSuccess: "#4ADE80",
      customOnSuccess: "#052E16",
      customSuccessContainer: "#164228",
      customOnSuccessContainer: "#DCFCE7",
      customError: "#F87171",
      customOnError: "#450A0A",
      customErrorContainer: "#482022",
      customOnErrorContainer: "#FEE2E2",
    },
  },
  crimson: {
    key: "crimson",
    name: "Crimson Rose",
    swatch: ["#C62828", "#FCE4E4"],
    widgetThemeIndex: 1,
    light: {
      background: "#FBF7F7",
      surface: "#FFFFFF",
      surfaceVariant: "#F5ECEC",
      outline: "#DBC7C7",
      outlineVariant: "#E8D8D8",
      onSurface: "#291819",
      onSurfaceVariant: "#70585A",
      primary: "#C62828",
      onPrimary: "#FFFFFF",
      primaryContainer: "#FCE4E4",
      onPrimaryContainer: "#7F1D1D",
      customSuccess: "#117A65",
      customOnSuccess: "#FFFFFF",
      customSuccessContainer: "#D1F2EB",
      customOnSuccessContainer: "#0B5345",
      customError: "#B71C1C",
      customOnError: "#FFFFFF",
      customErrorContainer: "#FADBD8",
      customOnErrorContainer: "#78281F",
    },
    dark: {
      background: "#1A1214",
      surface: "#24191C",
      surfaceVariant: "#302125",
      outline: "#563B42",
      outlineVariant: "#422D33",
      onSurface: "#FAF2F3",
      onSurfaceVariant: "#C2A5AA",
      primary: "#FCA5A5",
      onPrimary: "#240C0E",
      primaryContainer: "#4A2429",
      onPrimaryContainer: "#FEE2E2",
      customSuccess: "#5EEAD4",
      customOnSuccess: "#042F2E",
      customSuccessContainer: "#143D39",
      customOnSuccessContainer: "#CCFBF1",
      customError: "#FDA4AF",
      customOnError: "#4C0519",
      customErrorContainer: "#521E28",
      customOnErrorContainer: "#FFE4E6",
    },
  },
  amber: {
    key: "amber",
    name: "Amber Ochre",
    swatch: ["#B45309", "#FEF0D6"],
    widgetThemeIndex: 5,
    light: {
      background: "#FBF9F4",
      surface: "#FFFFFF",
      surfaceVariant: "#F4EFE4",
      outline: "#D9CEB6",
      outlineVariant: "#E6DEC9",
      onSurface: "#261E14",
      onSurfaceVariant: "#6E604F",
      primary: "#B45309",
      onPrimary: "#FFFFFF",
      primaryContainer: "#FEF0D6",
      onPrimaryContainer: "#78350F",
      customSuccess: "#1E7E48",
      customOnSuccess: "#FFFFFF",
      customSuccessContainer: "#DCF5E6",
      customOnSuccessContainer: "#114D2B",
      customError: "#BA2D2D",
      customOnError: "#FFFFFF",
      customErrorContainer: "#FDE8E8",
      customOnErrorContainer: "#7A1C1C",
    },
    dark: {
      background: "#191510",
      surface: "#231D16",
      surfaceVariant: "#2F271E",
      outline: "#544535",
      outlineVariant: "#403528",
      onSurface: "#FAF6EF",
      onSurfaceVariant: "#BFB3A1",
      primary: "#FCD34D",
      onPrimary: "#241705",
      primaryContainer: "#453219",
      onPrimaryContainer: "#FEF3C7",
      customSuccess: "#6EE7B7",
      customOnSuccess: "#063B25",
      customSuccessContainer: "#154030",
      customOnSuccessContainer: "#D1FAE5",
      customError: "#FCA5A5",
      customOnError: "#450A0A",
      customErrorContainer: "#4B2226",
      customOnErrorContainer: "#FEE2E2",
    },
  },
  slate: {
    key: "slate",
    name: "Graphite Slate",
    swatch: ["#3F3D56", "#E6E6EF"],
    widgetThemeIndex: 8,
    light: {
      background: "#F7F7FA",
      surface: "#FFFFFF",
      surfaceVariant: "#ECECF2",
      outline: "#CACAD8",
      outlineVariant: "#DCDCE6",
      onSurface: "#181822",
      onSurfaceVariant: "#5C5C70",
      primary: "#3F3D56",
      onPrimary: "#FFFFFF",
      primaryContainer: "#E6E6EF",
      onPrimaryContainer: "#252438",
      customSuccess: "#1B7F56",
      customOnSuccess: "#FFFFFF",
      customSuccessContainer: "#DCF5EA",
      customOnSuccessContainer: "#0F4D34",
      customError: "#C0392B",
      customOnError: "#FFFFFF",
      customErrorContainer: "#FADBD8",
      customOnErrorContainer: "#78281F",
    },
    dark: {
      background: "#121217",
      surface: "#1B1B22",
      surfaceVariant: "#25252F",
      outline: "#454556",
      outlineVariant: "#333340",
      onSurface: "#F2F2F7",
      onSurfaceVariant: "#A8A8BA",
      primary: "#C4C2D8",
      onPrimary: "#14141B",
      primaryContainer: "#313140",
      onPrimaryContainer: "#E8E8F2",
      customSuccess: "#6EE7B7",
      customOnSuccess: "#063B25",
      customSuccessContainer: "#154030",
      customOnSuccessContainer: "#D1FAE5",
      customError: "#F87171",
      customOnError: "#450A0A",
      customErrorContainer: "#482022",
      customOnErrorContainer: "#FEE2E2",
    },
  },
};

export const APP_THEME_LIST = Object.values(APP_THEMES);

export function getPaperTheme(
  appThemeKey: AppThemeKey,
  colorScheme: ColorSchemeName,
): CustomPaperTheme {
  const isDark = colorScheme === "dark";
  const def = APP_THEMES[appThemeKey] ?? APP_THEMES.indigo;
  const p = isDark ? def.dark : def.light;
  const base = isDark ? MD3DarkTheme : MD3LightTheme;

  return {
    ...base,
    roundness: 4,
    colors: {
      ...base.colors,
      primary: p.primary,
      onPrimary: p.onPrimary,
      primaryContainer: p.primaryContainer,
      onPrimaryContainer: p.onPrimaryContainer,
      secondary: p.primary,
      onSecondary: p.onPrimary,
      secondaryContainer: p.primaryContainer,
      onSecondaryContainer: p.onPrimaryContainer,
      background: p.background,
      onBackground: p.onSurface,
      surface: p.surface,
      onSurface: p.onSurface,
      surfaceVariant: p.surfaceVariant,
      onSurfaceVariant: p.onSurfaceVariant,
      outline: p.outline,
      outlineVariant: p.outlineVariant,
      error: p.customError,
      onError: p.customOnError,
      errorContainer: p.customErrorContainer,
      onErrorContainer: p.customOnErrorContainer,
      elevation: {
        ...base.colors.elevation,
        level0: "transparent",
        level1: p.surface,
        level2: p.surfaceVariant,
        level3: p.surfaceVariant,
        level4: p.surfaceVariant,
        level5: p.surfaceVariant,
      },
      customSuccess: p.customSuccess,
      customOnSuccess: p.customOnSuccess,
      customSuccessContainer: p.customSuccessContainer,
      customOnSuccessContainer: p.customOnSuccessContainer,
      customError: p.customError,
      customOnError: p.customOnError,
      customErrorContainer: p.customErrorContainer,
      customOnErrorContainer: p.customOnErrorContainer,
    },
  };
}

export const paperThemeDark: CustomPaperTheme = getPaperTheme("indigo", "dark");
export const paperThemeLight: CustomPaperTheme = getPaperTheme("indigo", "light");
