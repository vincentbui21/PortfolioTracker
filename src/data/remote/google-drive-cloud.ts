import type { GoogleDriveBackupStorage } from "./google-drive-backup";

const GOOGLE_DRIVE_API_URL = "https://www.googleapis.com/drive/v3/files";
const GOOGLE_DRIVE_UPLOAD_URL = "https://www.googleapis.com/upload/drive/v3/files";

type FetchLike = typeof fetch;

export type GoogleDriveCloudStorageOptions = {
  accessToken: string;
  namespace?: string;
  fetchImpl?: FetchLike;
};

function createAuthHeaders(accessToken: string, contentType?: string) {
  return {
    Authorization: `Bearer ${accessToken}`,
    ...(contentType ? { "Content-Type": contentType } : {})
  };
}

function createGoogleDriveFileName(key: string, namespace: string) {
  const safeKey = key.trim().toLowerCase().replace(/[^a-z0-9._-]/g, "-");
  return `${namespace}-${safeKey || "default"}.json`;
}

async function parseResponseError(response: Response, fallbackMessage: string) {
  try {
    const payload = await response.json() as { error?: { message?: string } };
    return payload.error?.message ?? fallbackMessage;
  } catch {
    return fallbackMessage;
  }
}

async function findGoogleDriveFileId({
  fileName,
  accessToken,
  fetchImpl
}: {
  fileName: string;
  accessToken: string;
  fetchImpl: FetchLike;
}) {
  const query = encodeURIComponent(`name='${fileName}' and 'appDataFolder' in parents and trashed=false`);
  const response = await fetchImpl(`${GOOGLE_DRIVE_API_URL}?spaces=appDataFolder&fields=files(id,name,modifiedTime)&q=${query}`, {
    method: "GET",
    headers: createAuthHeaders(accessToken)
  });

  if (!response.ok) {
    const message = await parseResponseError(response, "Unable to query Google Drive backup files.");
    throw new Error(message);
  }

  const payload = await response.json() as { files?: Array<{ id: string }> };
  return payload.files?.[0]?.id ?? null;
}

async function createGoogleDriveFile({
  fileName,
  value,
  accessToken,
  fetchImpl
}: {
  fileName: string;
  value: string;
  accessToken: string;
  fetchImpl: FetchLike;
}) {
  const boundary = `portfolio-tracker-${Date.now()}`;
  const body = [
    `--${boundary}`,
    "Content-Type: application/json; charset=UTF-8",
    "",
    JSON.stringify({
      name: fileName,
      parents: ["appDataFolder"]
    }),
    `--${boundary}`,
    "Content-Type: application/json",
    "",
    value,
    `--${boundary}--`
  ].join("\r\n");

  const response = await fetchImpl(`${GOOGLE_DRIVE_UPLOAD_URL}?uploadType=multipart&fields=id`, {
    method: "POST",
    headers: createAuthHeaders(accessToken, `multipart/related; boundary=${boundary}`),
    body
  });

  if (!response.ok) {
    const message = await parseResponseError(response, "Unable to create Google Drive backup file.");
    throw new Error(message);
  }
}

async function updateGoogleDriveFile({
  fileId,
  value,
  accessToken,
  fetchImpl
}: {
  fileId: string;
  value: string;
  accessToken: string;
  fetchImpl: FetchLike;
}) {
  const response = await fetchImpl(`${GOOGLE_DRIVE_UPLOAD_URL}/${fileId}?uploadType=media`, {
    method: "PATCH",
    headers: createAuthHeaders(accessToken, "application/json"),
    body: value
  });

  if (!response.ok) {
    const message = await parseResponseError(response, "Unable to update Google Drive backup file.");
    throw new Error(message);
  }
}

export function createGoogleDriveCloudStorage({
  accessToken,
  namespace = "portfolio-tracker",
  fetchImpl = fetch
}: GoogleDriveCloudStorageOptions): GoogleDriveBackupStorage {
  return {
    async getItem(key: string) {
      const fileName = createGoogleDriveFileName(key, namespace);
      const fileId = await findGoogleDriveFileId({ fileName, accessToken, fetchImpl });

      if (!fileId) {
        return null;
      }

      const response = await fetchImpl(`${GOOGLE_DRIVE_API_URL}/${fileId}?alt=media`, {
        method: "GET",
        headers: createAuthHeaders(accessToken)
      });

      if (response.status === 404) {
        return null;
      }

      if (!response.ok) {
        const message = await parseResponseError(response, "Unable to read Google Drive backup file.");
        throw new Error(message);
      }

      return response.text();
    },
    async setItem(key: string, value: string) {
      const fileName = createGoogleDriveFileName(key, namespace);
      const fileId = await findGoogleDriveFileId({ fileName, accessToken, fetchImpl });

      if (!fileId) {
        await createGoogleDriveFile({ fileName, value, accessToken, fetchImpl });
        return;
      }

      await updateGoogleDriveFile({ fileId, value, accessToken, fetchImpl });
    }
  };
}
