import { NativeTabs } from "expo-router/unstable-native-tabs";
import { useColorScheme, Text } from "react-native";

import { getThemeColors } from "@/constants/theme";
import { useGlobalState } from "@/lib/gState";

export default function AppTabs() {
  const scheme = useColorScheme();
  const appThemeKey = useGlobalState((s) => s.appThemeKey);
  const colors = getThemeColors(appThemeKey, scheme);

  return (
    <NativeTabs
      backgroundColor={colors.background}
      indicatorColor={colors.backgroundSelected}
      labelStyle={{ selected: { color: colors.text } }}
    >
      <NativeTabs.Trigger name="index">
        <NativeTabs.Trigger.Label>Home</NativeTabs.Trigger.Label>
        <NativeTabs.Trigger.Icon
          src={require("@/assets/images/tabIcons/home.png")}
          renderingMode="template"
        />
      </NativeTabs.Trigger>

      <NativeTabs.Trigger name="stats">
        <NativeTabs.Trigger.Label>Stats</NativeTabs.Trigger.Label>
        <NativeTabs.Trigger.Icon
          // src={<MaterialDesignIcons name="chart-arc" />}
          md={"data_usage"}
          // renderingMode="template"
        />
      </NativeTabs.Trigger>
      <NativeTabs.Trigger name="goals">
        <NativeTabs.Trigger.Label>Goals</NativeTabs.Trigger.Label>
        <NativeTabs.Trigger.Icon
          // src={<MaterialDesignIcons name="chart-arc" />}
          md={"flag"}
          // renderingMode="template"
        />
      </NativeTabs.Trigger>
      <NativeTabs.Trigger name="shoping-list">
        <NativeTabs.Trigger.Label>Shopping List</NativeTabs.Trigger.Label>
        <NativeTabs.Trigger.Icon md={"shopping_cart"} />
      </NativeTabs.Trigger>
      <NativeTabs.Trigger name="setting">
        <NativeTabs.Trigger.Label>Setting</NativeTabs.Trigger.Label>
        <NativeTabs.Trigger.Icon md={"settings"} />
      </NativeTabs.Trigger>

      {__DEV__ && (
        <NativeTabs.Trigger name="dev">
          <NativeTabs.Trigger.Label>Dev</NativeTabs.Trigger.Label>
          <NativeTabs.Trigger.Icon md={"code"} />
        </NativeTabs.Trigger>
      )}
    </NativeTabs>
  );
}
