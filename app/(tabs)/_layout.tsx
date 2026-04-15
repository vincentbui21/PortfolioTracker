import { Ionicons } from "@expo/vector-icons";
import { Tabs } from "expo-router";
import { ComponentProps } from "react";

import { colors, spacing, touchTargets, typography } from "@/src/theme/design-tokens";

type IconName = ComponentProps<typeof Ionicons>["name"];

function TabIcon({ name, color }: { name: IconName; color: string }) {
  return <Ionicons name={name} size={22} color={color} />;
}

export default function TabsLayout() {
  return (
    <Tabs
      screenOptions={{
        headerShown: false,
        tabBarActiveTintColor: colors.primaryAction,
        tabBarInactiveTintColor: colors.textMuted,
        tabBarStyle: {
          borderTopColor: colors.divider,
          backgroundColor: colors.surfaceElevated,
          height: 66,
          paddingTop: spacing.sm,
          paddingBottom: spacing.sm
        },
        tabBarItemStyle: {
          minHeight: touchTargets.comfortable,
          paddingVertical: spacing.xs
        },
        tabBarLabelStyle: {
          color: colors.textMuted,
          ...typography.label
        }
      }}
    >
      <Tabs.Screen
        name="dashboard"
        options={{
          title: "Dashboard",
          tabBarIcon: ({ color }) => <TabIcon name="grid-outline" color={color} />
        }}
      />
      <Tabs.Screen
        name="holdings"
        options={{
          title: "Holdings",
          tabBarIcon: ({ color }) => <TabIcon name="wallet-outline" color={color} />
        }}
      />
      <Tabs.Screen
        name="activity"
        options={{
          title: "Activity",
          tabBarIcon: ({ color }) => <TabIcon name="time-outline" color={color} />
        }}
      />
      <Tabs.Screen
        name="audit"
        options={{
          title: "Audit",
          tabBarIcon: ({ color }) => <TabIcon name="document-text-outline" color={color} />
        }}
      />
      <Tabs.Screen
        name="settings"
        options={{
          title: "Settings",
          tabBarIcon: ({ color }) => <TabIcon name="settings-outline" color={color} />
        }}
      />
    </Tabs>
  );
}