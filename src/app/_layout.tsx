import {
  DarkTheme,
  DefaultTheme,
  Stack,
  ThemeProvider,
  useRootNavigationState,
  useRouter,
} from "expo-router";
import * as SplashScreen from "expo-splash-screen";
import { Text, useColorScheme } from "react-native";
import { PaperProvider } from "react-native-paper";

import { AnimatedSplashOverlay } from "@/components/animated-icon";
import AddTags from "@/components/ui/AddTags";
import { Confirm } from "@/components/ui/Confirm";
import GlobalSnackbar from "@/components/ui/Snakbar";
import { useDatabaseMigrations } from "@/db";
import ReactiveKVStore from "@/lib/reactiveKV";
import { useEffect, useLayoutEffect, useMemo, useRef } from "react";
import { KeyboardProvider } from "react-native-keyboard-controller";
import { getPaperTheme } from "@/constants/paperTheme";
import { getThemeColors } from "@/constants/theme";
import { useGlobalState } from "@/lib/gState";
import "react-native-reanimated";
import "react-native-gesture-handler";
import { useShareIntent } from "expo-share-intent";
import { log } from "@/lib/log";
import { extractSharedPdfPath } from "@/lib/pdfParser/shareIntentUtils";
import QrModal from "@/components/ui/QrModal";
import { setupGeofenceListeners } from "@/lib/setupGeofenceListeners";
import { syncActiveGeofences } from "@/lib/syncGeofences";
import * as AppExitWatcher from "app-exit-watcher";

SplashScreen.preventAutoHideAsync().catch((e) => {
  log.error(e);
});

export default function TabLayout() {
  const colorScheme = useColorScheme();
  const router = useRouter();
  const rootNavigationState = useRootNavigationState();
  const isNavigationReady = Boolean(rootNavigationState?.key);
  // const title = useGlobalState((s) => s.title);
  const { success, error } = useDatabaseMigrations();
  const { hasShareIntent, shareIntent, resetShareIntent } = useShareIntent();

  const appThemeKey = useGlobalState((s) => s.appThemeKey);
  const initAppTheme = useGlobalState((s) => s.initAppTheme);

  const paperTheme = useMemo(() => {
    return getPaperTheme(appThemeKey, colorScheme);
  }, [appThemeKey, colorScheme]);

  const navigationTheme = useMemo(() => {
    const base = colorScheme === "dark" ? DarkTheme : DefaultTheme;
    const tc = getThemeColors(appThemeKey, colorScheme);
    return {
      ...base,
      colors: {
        ...base.colors,
        primary: tc.primary,
        background: tc.background,
        card: tc.surface,
        text: tc.text,
        border: tc.border,
      },
    };
  }, [appThemeKey, colorScheme]);

  useEffect(() => {
    initAppTheme();
    ReactiveKVStore.reactiveKVStoreInit();
    const listeners = setupGeofenceListeners();
    return () => {
      listeners.removeListeners();
    };
  }, []);

  useEffect(() => {
    log.info({ success, error });
    if (success) {
      syncActiveGeofences().catch(log.error);
    }
  }, [success, error]);

  useEffect(() => {
    if (!success || !isNavigationReady || !hasShareIntent) return;

    log.info(shareIntent);

    const pdfPath = extractSharedPdfPath(shareIntent);
    if (!pdfPath) return;

    // Navigate to Add Expense screen with unique shareNonce so repeated shares always trigger
    router.push({
      pathname: "/add-expense",
      params: {
        invoicePDFPath: pdfPath,
        shareNonce: String(Date.now()),
      },
    });

    resetShareIntent();
  }, [success, isNavigationReady, hasShareIntent, shareIntent, router, resetShareIntent]);

  const handledInitialTriggerRef = useRef(false);

  useEffect(() => {
    if (!success || !isNavigationReady || handledInitialTriggerRef.current) return;
    handledInitialTriggerRef.current = true;

    // Initial intent check on startup after root Stack is ready
    const initialPackage = AppExitWatcher.getInitialTriggerPackage();
    if (initialPackage) {
      router.push({
        pathname: "/add-expense",
        params: {
          from: "auto_watcher",
          sourcePackage: initialPackage,
        },
      });
    }
  }, [success, isNavigationReady, router]);

  useEffect(() => {
    // Dynamic event listener when app is brought to foreground
    const sub = AppExitWatcher.addAppExitListener((event) => {
      if (event.sourcePackage) {
        router.push({
          pathname: "/add-expense",
          params: {
            from: "auto_watcher",
            sourcePackage: event.sourcePackage,
          },
        });
      }
    });

    return () => {
      sub.remove();
    };
  }, []);

  const splashHideAsync = async () => {
    return new Promise((res, rej) => {
      const id = setInterval(() => {
        if (success) {
          SplashScreen.hideAsync().then(res).catch(rej);
          clearInterval(id);
        }
      }, 150);
    });
  };

  if (error) {
    return <Text>Migration error: {error.message}</Text>;
  }

  if (!success) {
    return null;
  }

  return (
    <ThemeProvider value={navigationTheme}>
      <KeyboardProvider>
        <PaperProvider theme={paperTheme}>
          {success ? (
            <AnimatedSplashOverlay splashHideAsync={splashHideAsync} />
          ) : null}
          {/*<AppTabs />*/}
          <AddTags />
          <GlobalSnackbar />
          <Confirm />
          <QrModal />
          <Stack screenOptions={{ headerShown: false }}>
            <Stack.Screen name="(tabs)" options={{ gestureEnabled: false }} />
            <Stack.Screen name="add-expense" />
            <Stack.Screen name="wallet" />
            <Stack.Screen name="split" />
            <Stack.Screen name="HelloWidgetPreviewScreen" />
            <Stack.Screen name="widgetSetting" />
            <Stack.Screen name="logScreen" />
            <Stack.Screen name="pdfParserTest" />
          </Stack>
        </PaperProvider>
      </KeyboardProvider>
    </ThemeProvider>
  );
}
