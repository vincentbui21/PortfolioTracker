import { Ionicons } from "@expo/vector-icons";
import { useFonts } from "expo-font";
import { Tabs } from "expo-router";
import { Text } from "react-native";
import { ComponentProps } from "react";

import { colors, spacing, touchTargets } from "@/src/theme/design-tokens";

type IconName = ComponentProps<typeof Ionicons>["name"];

function TabIcon({
  name,
  color,
  fallback,
  isReady,
  size = 26,
  fallbackSize = 22
}: {
  name: IconName;
  color: string;
  fallback: string;
  isReady: boolean;
  size?: number;
  fallbackSize?: number;
}) {
  if (!isReady) {
    return <Text style={{ fontSize: fallbackSize, color }}>{fallback}</Text>;
  }

  return <Ionicons name={name} size={size} color={color} />;
}

export default function TabsLayout() {
  const [iconFontLoaded] = useFonts({
    ...Ionicons.font
  });

  return (
    <Tabs
      screenOptions={{
        headerShown: false,
        tabBarLabelPosition: "below-icon",
        tabBarActiveTintColor: colors.primaryAction,
        tabBarInactiveTintColor: colors.textMuted,
        tabBarStyle: {
          borderTopWidth: 1,
          borderTopColor: colors.divider,
          backgroundColor: "#162238",
          height: 82,
          paddingTop: 8,
          paddingBottom: 10,
          elevation: 0,
          shadowOpacity: 0
        },
        tabBarItemStyle: {
          minHeight: touchTargets.comfortable,
          paddingVertical: spacing.xs
        },
        tabBarIconStyle: {
          marginBottom: 4
        },
        tabBarLabelStyle: {
          fontSize: 11,
          lineHeight: 14,
          fontWeight: "600",
          color: colors.textMuted
        }
      }}
    >
      <Tabs.Screen
        name="dashboard"
        options={{
          title: "Dashboard",
          tabBarLabel: "Home",
          tabBarIcon: ({ color }) => <TabIcon name="grid-outline" color={color} fallback="⌂" isReady={iconFontLoaded} />
        }}
      />
      <Tabs.Screen
        name="holdings"
        options={{
          title: "Holdings",
          tabBarLabel: "Assets",
          tabBarIcon: ({ color }) => <TabIcon name="wallet-outline" color={color} fallback="◈" isReady={iconFontLoaded} />
        }}
      />
      <Tabs.Screen
        name="spending"
        options={{
          title: "Spending",
          tabBarLabel: "Budget",
          tabBarIcon: ({ color }) => <TabIcon name="card-outline" color={color} fallback="₫" isReady={iconFontLoaded} />
        }}
      />
      <Tabs.Screen
        name="activity"
        options={{
          title: "Activity",
          tabBarLabel: "Log",
          tabBarIcon: ({ color }) => <TabIcon name="list-outline" color={color} fallback="≣" isReady={iconFontLoaded} size={28} fallbackSize={24} />
        }}
      />
      <Tabs.Screen
        name="audit"
        options={{
          title: "Audit",
          tabBarLabel: "Audit",
          tabBarIcon: ({ color }) => <TabIcon name="document-text-outline" color={color} fallback="▣" isReady={iconFontLoaded} />
        }}
      />
      <Tabs.Screen
        name="settings"
        options={{
          title: "Settings",
          tabBarLabel: "More",
          tabBarIcon: ({ color }) => <TabIcon name="settings-outline" color={color} fallback="⚙" isReady={iconFontLoaded} />
        }}
      />
    </Tabs>
  );
}