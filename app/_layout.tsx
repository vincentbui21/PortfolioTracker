import { Stack } from "expo-router";
import { useEffect } from "react";
import { StatusBar } from "expo-status-bar";
import { SafeAreaProvider } from "react-native-safe-area-context";
import { GestureHandlerRootView } from "react-native-gesture-handler";

import { usePortfolioStore } from "@/src/state/use-portfolio-store";

export default function RootLayout() {
  return (
    <GestureHandlerRootView style={{ flex: 1 }}>
      <SafeAreaProvider>
        <PortfolioBootstrapper />
        <Stack screenOptions={{ headerShown: false }}>
          <Stack.Screen name="(tabs)" />
        </Stack>
        <StatusBar style="light" />
      </SafeAreaProvider>
    </GestureHandlerRootView>
  );
}

function PortfolioBootstrapper() {
  const setLoading = usePortfolioStore((state) => state.setLoading);

  useEffect(() => {
    const timer = setTimeout(() => setLoading(false), 0);

    return () => clearTimeout(timer);
  }, [setLoading]);

  return (
    null
  );
}