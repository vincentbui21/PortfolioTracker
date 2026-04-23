import { Ionicons } from "@expo/vector-icons";
import { Tabs } from "expo-router";
import { ComponentProps } from "react";

import { colors, spacing, touchTargets } from "@/src/theme/design-tokens";

type IconName = ComponentProps<typeof Ionicons>["name"];

function TabIcon({
  name,
  color,
  size = 26
}: {
  name: IconName;
  color: string;
  size?: number;
}) {
  return <Ionicons name={name} size={size} color={color} />;
}

export default function TabsLayout() {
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
          tabBarIcon: ({ color, size }) => <TabIcon name="grid-outline" color={color} size={size} />
        }}
      />
      <Tabs.Screen
        name="holdings"
        options={{
          title: "Holdings",
          tabBarLabel: "Assets",
          tabBarIcon: ({ color, size }) => <TabIcon name="wallet-outline" color={color} size={size} />
        }}
      />
      <Tabs.Screen
        name="spending"
        options={{
          title: "Spending",
          tabBarLabel: "Budget",
          tabBarIcon: ({ color, size }) => <TabIcon name="card-outline" color={color} size={size} />
        }}
      />
      <Tabs.Screen
        name="activity"
        options={{
          title: "Activity",
          tabBarLabel: "Log",
          tabBarIcon: ({ color, size }) => <TabIcon name="list-outline" color={color} size={size} />
        }}
      />
      <Tabs.Screen
        name="audit"
        options={{
          title: "Audit",
          tabBarLabel: "Audit",
          tabBarIcon: ({ color, size }) => <TabIcon name="document-text-outline" color={color} size={size} />
        }}
      />
      <Tabs.Screen
        name="settings"
        options={{
          title: "Settings",
          tabBarLabel: "More",
          tabBarIcon: ({ color, size }) => <TabIcon name="settings-outline" color={color} size={size} />
        }}
      />
    </Tabs>
  );
}