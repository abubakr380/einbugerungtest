export const isNative = globalThis.Capacitor?.isNativePlatform?.() === true;
const native = isNative ? await import("./native-platform.js") : null;
export const deviceCredentials = native?.credentials;

export async function saveBackupFile(name, text, title) {
  if (native) return native.shareBackup(name, text, title);
  const url = URL.createObjectURL(new Blob([text], { type: "application/json" }));
  const link = document.createElement("a");
  link.href = url;
  link.download = name;
  link.click();
  setTimeout(() => URL.revokeObjectURL(url), 10000);
}

export async function readGerman(text) {
  if (native) return native.speakGerman(text);
  if (!globalThis.speechSynthesis) return false;
  const voice = speechSynthesis.getVoices().find(voice => voice.lang.toLowerCase().startsWith("de") && voice.localService);
  if (!voice) return false;
  const message = new SpeechSynthesisUtterance(text);
  message.voice = voice;
  message.lang = "de-DE";
  speechSynthesis.cancel();
  speechSynthesis.speak(message);
  return true;
}

export async function stopSpeech() {
  if (native) await native.stopSpeech();
  else globalThis.speechSynthesis?.cancel();
}

export function listenToDevice(handlers) { return native?.listen(handlers); }
export function scheduleStudyReminder(time, copy, requestPermission) {
  return native?.scheduleReminder(time, copy, requestPermission);
}
