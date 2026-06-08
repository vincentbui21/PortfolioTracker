import { Platform } from "react-native";

export type NotificationChannelKey = "price-alerts" | "sync-digest";

export type TestNotificationResult = {
  success: boolean;
  message: string;
};

async function sendWebNotification(title: string, body: string): Promise<TestNotificationResult> {
  if (typeof window === "undefined") {
    return {
      success: false,
      message: "Web notification API is unavailable in this environment."
    };
  }

  const NotificationApi = (globalThis as any).Notification;

  if (typeof NotificationApi !== "function") {
    return {
      success: false,
      message: "This browser does not support web notifications."
    };
  }

  let permission: NotificationPermission = NotificationApi.permission;

  if (permission !== "granted") {
    try {
      permission = await NotificationApi.requestPermission();
    } catch {
      permission = NotificationApi.permission;
    }
  }

  if (permission !== "granted") {
    return {
      success: false,
      message: "Notification permission is not granted in the browser."
    };
  }

  try {
    new NotificationApi(title, {
      body,
      tag: "portfolio-test-notification"
    });

    return {
      success: true,
      message: "Test notification sent in web preview."
    };
  } catch {
    return {
      success: false,
      message: "Browser failed to create a test notification."
    };
  }
}

async function sendNativeNotification(channelId: NotificationChannelKey, title: string, body: string): Promise<TestNotificationResult> {
  let Notifications: typeof import("expo-notifications");

  try {
    Notifications = await import("expo-notifications");
  } catch {
    return {
      success: false,
      message: "Native notification module is unavailable in this build. Rebuild the APK to include expo-notifications."
    };
  }

  const permissions = await Notifications.getPermissionsAsync();
  let granted = permissions.granted || permissions.ios?.status === Notifications.IosAuthorizationStatus.PROVISIONAL;

  if (!granted) {
    const requested = await Notifications.requestPermissionsAsync();
    granted = requested.granted || requested.ios?.status === Notifications.IosAuthorizationStatus.PROVISIONAL;
  }

  if (!granted) {
    return {
      success: false,
      message: "Notification permission is denied on this device. Enable it in system settings."
    };
  }

  if (Platform.OS === "android") {
    await Notifications.setNotificationChannelAsync(channelId, {
      name: channelId === "price-alerts" ? "Price alerts" : "Sync digest",
      importance: Notifications.AndroidImportance.DEFAULT,
      vibrationPattern: [0, 200, 120, 200],
      lightColor: "#8BFF3D"
    });
  }

  await Notifications.scheduleNotificationAsync({
    content: {
      title,
      body,
      sound: true,
      data: {
        source: "settings-test",
        channelId
      }
    },
    trigger: null
  });

  return {
    success: true,
    message: "Test notification scheduled successfully on this device."
  };
}

const DAILY_REPORT_NOTIFICATION_ID = "daily-report-scheduled";

export type DailyReportNotificationContent = {
  title?: string;
  body?: string;
};

export async function scheduleDailyReportNativeNotification(
  hour: number,
  minute: number,
  content?: DailyReportNotificationContent
): Promise<void> {
  if (Platform.OS === "web") {
    return;
  }

  try {
    const Notifications = await import("expo-notifications");
    await Notifications.cancelScheduledNotificationAsync(DAILY_REPORT_NOTIFICATION_ID).catch(() => {});
    await Notifications.scheduleNotificationAsync({
      identifier: DAILY_REPORT_NOTIFICATION_ID,
      content: {
        title: content?.title ?? "Daily portfolio report",
        body: content?.body ?? "Open the app to view today's performance.",
        sound: true
      },
      trigger: {
        type: Notifications.SchedulableTriggerInputTypes.DAILY,
        hour,
        minute
      }
    });
  } catch {
    // Silently fail — the in-app dynamic notification path remains the fallback.
  }
}

export async function cancelScheduledDailyReportNotification(): Promise<void> {
  if (Platform.OS === "web") {
    return;
  }

  try {
    const Notifications = await import("expo-notifications");
    await Notifications.cancelScheduledNotificationAsync(DAILY_REPORT_NOTIFICATION_ID).catch(() => {});
  } catch {
    // Ignore failures — notification may not have been scheduled.
  }
}

export async function sendTestNotification({
  channelId,
  title,
  body
}: {
  channelId: NotificationChannelKey;
  title: string;
  body: string;
}): Promise<TestNotificationResult> {
  if (Platform.OS === "web") {
    return sendWebNotification(title, body);
  }

  return sendNativeNotification(channelId, title, body);
}
