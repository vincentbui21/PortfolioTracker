import { Stack } from "expo-router";
import { useEffect } from "react";
import { StatusBar } from "expo-status-bar";
import { SafeAreaProvider } from "react-native-safe-area-context";
import { GestureHandlerRootView } from "react-native-gesture-handler";
import { Platform } from "react-native";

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
  const setOffline = usePortfolioStore((state) => state.setOffline);

  useEffect(() => {
    const timer = setTimeout(() => setLoading(false), 0);

    return () => clearTimeout(timer);
  }, [setLoading]);

  useEffect(() => {
    if (Platform.OS !== "web" || typeof window === "undefined") {
      return;
    }

    const updateConnectivity = () => setOffline(!window.navigator.onLine);

    updateConnectivity();

    window.addEventListener("online", updateConnectivity);
    window.addEventListener("offline", updateConnectivity);

    return () => {
      window.removeEventListener("online", updateConnectivity);
      window.removeEventListener("offline", updateConnectivity);
    };
  }, [setOffline]);

  return (
    null
  );
}