import type { GoogleDriveBackupStorage } from "./google-drive-backup";

type FetchLike = typeof fetch;

export function createAppsScriptBackupStorage({
  endpointUrl,
  secret,
  fetchImpl = fetch
}: {
  endpointUrl: string;
  secret: string;
  fetchImpl?: FetchLike;
}): GoogleDriveBackupStorage {
  const normalizedUrl = endpointUrl.trim();
  const normalizedSecret = secret.trim();

  return {
    async getItem(key: string) {
      const query = new URLSearchParams({
        secret: normalizedSecret,
        accountId: key
      });

      const response = await fetchImpl(`${normalizedUrl}?${query.toString()}`, {
        method: "GET"
      });

      if (!response.ok) {
        throw new Error(`Cloud restore failed with status ${response.status}.`);
      }

      const payload = await response.json() as {
        success?: boolean;
        payload?: unknown;
        error?: string;
      };

      if (!payload.success || typeof payload.payload === "undefined") {
        return null;
      }

      return JSON.stringify(payload.payload);
    },
    async setItem(key: string, value: string) {
      const parsedPayload = JSON.parse(value) as unknown;
      const response = await fetchImpl(normalizedUrl, {
        method: "POST",
        headers: {
          "Content-Type": "application/json"
        },
        body: JSON.stringify({
          secret: normalizedSecret,
          accountId: key,
          payload: parsedPayload
        })
      });

      if (!response.ok) {
        throw new Error(`Cloud backup failed with status ${response.status}.`);
      }

      const payload = await response.json() as {
        success?: boolean;
        error?: string;
      };

      if (!payload.success) {
        throw new Error(payload.error ?? "Cloud backup failed.");
      }
    }
  };
}
