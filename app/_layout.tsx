import { Ionicons } from "@expo/vector-icons";
import { useFonts } from "expo-font";
import { Stack } from "expo-router";
import * as SplashScreen from "expo-splash-screen";
import { useEffect } from "react";
import { StatusBar } from "expo-status-bar";
import { SafeAreaProvider } from "react-native-safe-area-context";
import { GestureHandlerRootView } from "react-native-gesture-handler";
import { AppState, Platform } from "react-native";

import { bootstrapPortfolioStore, usePortfolioStore } from "@/src/state/use-portfolio-store";

SplashScreen.preventAutoHideAsync();

const CONNECTIVITY_PROBE_URLS = [
  "https://expo.dev",
  "https://www.google.com/generate_204"
] as const;

async function probeInternetConnectivity(timeoutMs = 3500) {
  for (const url of CONNECTIVITY_PROBE_URLS) {
    const controller = new AbortController();
    const timeoutId = setTimeout(() => controller.abort(), timeoutMs);

    try {
      await fetch(url, {
        method: "HEAD",
        cache: "no-store",
        signal: controller.signal
      });

      return true;
    } catch {
      // Try the next probe endpoint.
    } finally {
      clearTimeout(timeoutId);
    }
  }

  return false;
}

export default function RootLayout() {
  const [fontsLoaded, fontError] = useFonts({
    ...Ionicons.font
  });

  useEffect(() => {
    if (fontsLoaded || fontError) {
      void SplashScreen.hideAsync();
    }
  }, [fontsLoaded, fontError]);

  if (!fontsLoaded && !fontError) {
    return null;
  }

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
  const refreshPortfolio = usePortfolioStore((state) => state.refreshPortfolio);

  useEffect(() => {
    let isMounted = true;

    void (async () => {
      try {
        await bootstrapPortfolioStore();

        if (isMounted && Platform.OS !== "web") {
          const isOnline = await probeInternetConnectivity();

          if (!isMounted) {
            return;
          }

          setOffline(!isOnline);

          if (isOnline) {
            void refreshPortfolio();
          }
        }
      } finally {
        if (isMounted) {
          setLoading(false);
        }
      }
    })();

    return () => {
      isMounted = false;
    };
  }, [refreshPortfolio, setLoading, setOffline]);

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

  useEffect(() => {
    if (Platform.OS === "web") {
      return;
    }

    let isMounted = true;
    let isProbing = false;

    const syncConnectivity = async () => {
      if (!isMounted || isProbing) {
        return;
      }

      isProbing = true;

      try {
        const isOnline = await probeInternetConnectivity();

        if (isMounted) {
          setOffline(!isOnline);
        }
      } finally {
        isProbing = false;
      }
    };

    void syncConnectivity();

    const intervalId = setInterval(() => {
      void syncConnectivity();
    }, 15000);

    const appStateSubscription = AppState.addEventListener("change", (nextState) => {
      if (nextState === "active") {
        void syncConnectivity();
      }
    });

    return () => {
      isMounted = false;
      clearInterval(intervalId);
      appStateSubscription.remove();
    };
  }, [setOffline]);

  return (
    null
  );
}
