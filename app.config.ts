import { ConfigContext, ExpoConfig } from "expo/config";
import { version } from "./package.json";

export default ({ config }: ConfigContext): ExpoConfig => {
  const isDev = process.env.APP_ENV === "development";
  const appSplashScreenBackgroundColor = "#161422";

  const androidPackage = isDev
    ? "com.ak22git7488.akemsmobile.dev"
    : "com.ak22git7488.akemsmobile";

  const iosBundleIdentifier = isDev
    ? "com.ak22git7488.akemsmobile.dev"
    : "com.ak22git7488.akemsmobile";

  return {
    ...config,

    name: isDev ? "AK EMS Mobile Dev" : "AK EMS Mobile",
    slug: "ak-ems-mobile",
    version,

    orientation: "portrait",
    icon: "./assets/images/icon.png",

    scheme: isDev ? "akemsmobile-dev" : "akemsmobile",

    userInterfaceStyle: "automatic",

    ios: {
      icon: "./assets/expo.icon",
      bundleIdentifier: iosBundleIdentifier,
      infoPlist: {
        NSLocationWhenInUseUsageDescription:
          "This app requires your location to set shopping list geofence reminders.",
        NSLocationAlwaysAndWhenInUseUsageDescription:
          "This app requires background location to notify you when you arrive near your shopping destination.",
        NSLocationAlwaysUsageDescription:
          "This app requires background location to notify you when you arrive near your shopping destination.",
        UIBackgroundModes: ["location"],
      },
    },

    android: {
      adaptiveIcon: {
        backgroundColor: "#161422",
        foregroundImage: "./assets/images/android-icon-foreground.png",
        backgroundImage: "./assets/images/android-icon-background.png",
        monochromeImage: "./assets/images/android-icon-monochrome.png",
      },

      permissions: [
        "android.permission.READ_EXTERNAL_STORAGE",
        "android.permission.WRITE_EXTERNAL_STORAGE",
        "android.permission.SEND_SMS",
        "android.permission.ACCESS_FINE_LOCATION",
        "android.permission.ACCESS_COARSE_LOCATION",
        "android.permission.ACCESS_BACKGROUND_LOCATION",
        "android.permission.READ_CONTACTS",
        "android.permission.POST_NOTIFICATIONS",
        "android.permission.WAKE_LOCK",
        "android.permission.FOREGROUND_SERVICE",
        "android.permission.FOREGROUND_SERVICE_LOCATION",
      ],

      predictiveBackGestureEnabled: false,

      package: androidPackage,

      intentFilters: [
        {
          action: "SEND",
          data: [
            {
              mimeType: "application/pdf",
            },
          ],
          category: ["DEFAULT"],
        },
        {
          action: "VIEW",
          category: ["DEFAULT", "BROWSABLE"],
          data: [
            { scheme: "content", mimeType: "application/pdf" },
            { scheme: "file", mimeType: "application/pdf" },
          ],
        },
      ],
    },

    web: {
      output: "static",
      favicon: "./assets/images/favicon.png",
    },

    plugins: [
      "expo-router",

      [
        "expo-splash-screen",
        {
          backgroundColor: appSplashScreenBackgroundColor,
          image: "./assets/images/splash-icon.png",
          imageWidth: 200,
        },
      ],

      "expo-secure-store",
      "expo-background-task",
      "expo-sharing",
      "expo-sqlite",
      "expo-widgets",
      [
        "expo-image-picker",
        {
          photosPermission:
            "Allow $(PRODUCT_NAME) to access your photos to attach note receipts.",
          cameraPermission:
            "Allow $(PRODUCT_NAME) to access your camera to take note receipt photos.",
        },
      ],

      [
        "react-native-android-widget",
        {
          fonts: ["./assets/fonts/Inter.ttf"],

          widgets: [
            {
              name: "Transactions",
              label: "Expense Transactions List",
              minWidth: "110dp",
              minHeight: "70dp",
              targetCellWidth: 4,
              targetCellHeight: 2,
              resizeMode: "horizontal|vertical",
              description:
                "Expense Transactions List for tracking your expenses",
              previewImage: "./assets/hello.png",
              updatePeriodMillis: 1800000,
            },
            {
              name: "ShoppingList",
              label: "Shoping list widget",
              minWidth: "110dp",
              minHeight: "70dp",
              targetCellWidth: 4,
              targetCellHeight: 2,
              resizeMode: "horizontal|vertical",
              description:
                "Expense Shopping List for tracking your shopping expenses",
              previewImage: "./assets/hello.png",
              updatePeriodMillis: 1800000,
            },
          ],
        },
      ],

      [
        "expo-build-properties",
        {
          android: {
            buildArchs: isDev ? ["arm64-v8a", "x86_64"] : ["arm64-v8a"],
            extraGradleProperties: {
              "org.gradle.jvmargs":
                "-Xmx2048m -XX:MaxMetaspaceSize=512m -Dhttps.protocols=TLSv1.2,TLSv1.3 -Dorg.gradle.internal.http.socketTimeout=120000 -Dorg.gradle.internal.http.connectionTimeout=120000",
              // "-Xmx4096m -XX:MaxMetaspaceSize=1024m -Dhttps.protocols=TLSv1.2,TLSv1.3 -Dorg.gradle.internal.http.socketTimeout=120000 -Dorg.gradle.internal.http.connectionTimeout=120000",
              // "org.gradle.jvmargs": "-Xmx4096m -XX:MaxMetaspaceSize=1024m
              "org.gradle.workers.max": "2",
              "org.gradle.parallel": "false",
            },
            packagingOptions: {
              pickFirst: [
                "**/libc++_shared.so",
                "**/libfbjni.so",
                "**/libjsi.so",
                "**/libreactnativejni.so",
              ],
            },
          },
        },
      ],
      "@maplibre/maplibre-react-native",
      "./scripts/withDisableLint.js",
      "./scripts/withSplitApks.js",
      "./scripts/withAppExitWatcher.js",
    ],

    experiments: {
      typedRoutes: true,
      reactCompiler: true,
    },

    extra: {
      router: {},

      eas: {
        projectId: "cebda3ce-15a0-4b79-a427-5945013ea8cd",
      },

      appEnv: isDev ? "development" : "production",
    },
    // updates: {
    //   url: "https://u.expo.dev/cebda3ce-15a0-4b79-a427-5945013ea8cd",
    // },
    runtimeVersion: {
      policy: "appVersion",
    },
  };
};
