"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.createAppsScriptBackupStorage = createAppsScriptBackupStorage;
function createAppsScriptBackupStorage({ endpointUrl, secret, fetchImpl = fetch }) {
    const normalizedUrl = endpointUrl.trim();
    const normalizedSecret = secret.trim();
    return {
        async getItem(key) {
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
            const payload = await response.json();
            if (!payload.success || typeof payload.payload === "undefined") {
                return null;
            }
            return JSON.stringify(payload.payload);
        },
        async setItem(key, value) {
            const parsedPayload = JSON.parse(value);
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
            const payload = await response.json();
            if (!payload.success) {
                throw new Error(payload.error ?? "Cloud backup failed.");
            }
        }
    };
}
