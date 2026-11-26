import { App } from "@capacitor/app";
import { Capacitor } from "@capacitor/core";
import { Directory, Encoding, Filesystem } from "@capacitor/filesystem";
import { LocalNotifications } from "@capacitor/local-notifications";
import { Share } from "@capacitor/share";
import { SecureStorage } from "@aparajita/capacitor-secure-storage";
import { KeychainAccess } from "@aparajita/capacitor-secure-storage/dist/esm/definitions.js";
import { TextToSpeech } from "@capacitor-community/text-to-speech";

const key = "eintest.privateDevice";
const reminderId = 48261;

export const credentials = {
  get: () => SecureStorage.get(key, false, false),
  set: value => SecureStorage.set(key, value, false, false, KeychainAccess.whenUnlockedThisDeviceOnly),
  remove: () => SecureStorage.remove(key, false)
};

export async function shareBackup(name, text) {
  const folder = `eintest-backup-${crypto.randomUUID()}`;
  const { uri } = await Filesystem.writeFile({ path: `${folder}/${name}`, data: text,
    directory: Directory.Cache, encoding: Encoding.UTF8, recursive: true });
  try { await Share.share({ title: "EinTest-Sicherung", files: [uri] }); }
  finally {
    // Sharing targets can read the URI after the sheet closes.
    setTimeout(() => { void Filesystem.rmdir({ path: folder, directory: Directory.Cache, recursive: true }).catch(() => {}); }, 60_000);
  }
}

export async function speakGerman(text) {
  const { voices } = await TextToSpeech.getSupportedVoices();
  const voice = voices.findIndex(entry => entry.lang.toLowerCase().startsWith("de") && entry.localService);
  if (voice === -1) return false;
  await TextToSpeech.speak({ text, lang: "de-DE", voice });
  return true;
}

export function stopSpeech() { return TextToSpeech.stop().catch(() => {}); }

export async function listen({ resume, today, back }) {
  await Promise.all([
    App.addListener("appStateChange", ({ isActive }) => { if (isActive) resume(); }),
    LocalNotifications.addListener("localNotificationActionPerformed", ({ notification }) => {
      if (notification.id === reminderId) today();
    })
  ]);
  if (Capacitor.getPlatform() === "android") {
    await App.addListener("backButton", () => { if (back() === false) void App.minimizeApp(); });
  }
}

export async function scheduleReminder(time) {
  if (time) {
    const status = await LocalNotifications.checkPermissions();
    if (status.display !== "granted" && (await LocalNotifications.requestPermissions()).display !== "granted") return false;
  }
  await LocalNotifications.cancel({ notifications: [{ id: reminderId }] });
  if (!time) return true;
  const [hour, minute] = time.split(":").map(Number);
  await LocalNotifications.schedule({ notifications: [{
    id: reminderId, title: "Heute für den Einbürgerungstest üben", body: "Öffne deinen EinTest-Lernplan.",
    schedule: { on: { hour, minute, second: 0 } }
  }] });
  return true;
}
