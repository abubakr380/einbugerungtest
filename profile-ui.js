import { MAX_PROFILE_BYTES } from "./learning-progress.js";
import { saveBackupFile } from "./platform.js";

const $ = selector => document.querySelector(selector);

export function renderProfile(store) {
  const connected = Boolean(store.auth);
  const legacy = store.scope.startsWith("legacy:");
  $("#profile-current").textContent = connected ? store.auth.label || "Privates Cloud-Profil" :
    legacy ? `Bisheriges Profil auf diesem Gerät · ${store.scope.slice(7)}` : "Lokal auf diesem Gerät";
  $("#profile-guest").hidden = connected;
  $("#profile-paired").hidden = !connected;
  $("#refresh-legacy").hidden = !legacy;
  const names = store.localProfiles();
  $("#local-profile-form").hidden = !names.length;
  const selection = $("#local-profile");
  if (document.activeElement !== selection) {
    selection.replaceChildren(new Option("Gast", ""), ...names.map(name => new Option(name, name)));
    selection.value = legacy ? store.scope.slice(7) : "";
  }
}

export function bindProfile(store, { showToast, openConfirm }) {
  let busy = false;
  const bind = (selector, action, type = "click") => $(selector).addEventListener(type, async event => {
    event.preventDefault();
    if (busy) return;
    busy = true;
    const control = event.submitter || event.currentTarget;
    if (control instanceof HTMLButtonElement) control.disabled = true;
    try { await action(event); }
    catch (error) { showToast(error.message); }
    finally {
      busy = false;
      if (control instanceof HTMLButtonElement) control.disabled = false;
    }
  });
  const showCode = (title, code, guidance) => {
    $("#pairing-title").textContent = title;
    $("#pairing-help").textContent = guidance;
    $("#pairing-code").value = code;
    $("#pairing-dialog").showModal();
  };
  const listDevices = async () => {
    const { devices } = await store.listDevices();
    const list = $("#connected-devices");
    const date = new Intl.DateTimeFormat("de-DE", { dateStyle: "medium", timeStyle: "short" });
    list.replaceChildren(...devices.map(device => {
      const item = document.createElement("li");
      item.textContent = device.current ? "Dieses Gerät" : `Verbunden am ${date.format(device.addedAt)}`;
      if (!device.current) {
        const button = document.createElement("button");
        button.type = "button";
        button.className = "secondary-button";
        button.textContent = "Trennen";
        button.addEventListener("click", async () => {
          button.disabled = true;
          try { await store.revokeDevice(device.id); await listDevices(); }
          catch (error) { showToast(error.message); button.disabled = false; }
        });
        item.append(button);
      }
      return item;
    }));
    list.hidden = false;
  };
  bind("#profile-form", async () => {
    const recovery = await store.create($("#username").value, $("#include-local").checked);
    showCode("Wiederherstellungscode", recovery,
      "Bewahre diesen Code privat auf. Er verbindet ein neues Gerät, falls du keinen Zugriff mehr auf das alte hast.");
    $("#profile-form").reset();
  }, "submit");
  bind("#local-profile-form", async () => {
    await store.useLocalProfile($("#local-profile").value);
    showToast("Lokales Lernprofil geöffnet.");
  }, "submit");
  bind("#join-form", async () => {
    await store.join($("#pairing-input").value);
    $("#join-form").reset();
    showToast("Gerät verbunden.");
  }, "submit");
  bind("#pair-device", async () => {
    const { code } = await store.issueCode();
    showCode("Gerät verbinden", code, "Gib den Code auf dem zweiten Gerät unter Lernprofil ein. Er gilt fünf Minuten und kann einmal verwendet werden.");
  });
  bind("#copy-code", async () => {
    const input = $("#pairing-code");
    input.select();
    if (navigator.clipboard) await navigator.clipboard.writeText(input.value);
    else if (!document.execCommand("copy")) { showToast("Der Code ist markiert und kann manuell kopiert werden."); return; }
    showToast("Code kopiert.");
  });
  $("#pairing-dialog").addEventListener("close", () => { $("#pairing-code").value = ""; });
  bind("#list-devices", listDevices);
  bind("#sync-now", () => store.sync());
  bind("#refresh-legacy", async () => {
    await store.refreshLegacy();
    showToast("Früherer Cloud-Stand übernommen.");
  });
  bind("#disconnect-profile", async () => {
    await store.disconnect();
    $("#connected-devices").hidden = true;
  });
  bind("#delete-profile", () => openConfirm({
    title: "Cloud-Profil löschen?",
    message: "Die gespeicherten Lerndaten und Geräteverbindungen dieses Cloud-Profils werden endgültig gelöscht.",
    confirmLabel: "Profil löschen",
    action: async () => {
      const remoteConfirmed = await store.deleteProfile();
      $("#connected-devices").hidden = true;
      showToast(remoteConfirmed ? "Cloud-Profil gelöscht." : "Lokale Kopie gelöscht. Die Cloud-Verbindung war bereits getrennt.");
    }
  }));
  bind("#export-progress", () => saveBackupFile(
    `eintest-fortschritt-${new Date().toISOString().slice(0, 10)}.json`, store.exportData()
  ));
  bind("#restore-progress", () => $("#restore-file").click());
  bind("#restore-file", async event => {
    const [file] = event.currentTarget.files;
    event.currentTarget.value = "";
    if (!file) return;
    if (file.size > MAX_PROFILE_BYTES * 2) throw new Error("Die Sicherungsdatei ist zu groß.");
    const text = await file.text();
    const preview = store.inspectBackup(text);
    const { totals, bookmarks, examHistory } = preview.summary;
    openConfirm({
      title: "Sicherung übernehmen?",
      message: `Die Datei enthält ${totals.answered} Antworten, ${examHistory.length} Probeprüfungen und ${bookmarks.size} Lesezeichen. Sie wird mit diesem Lernprofil zusammengeführt.`,
      confirmLabel: "Übernehmen",
      action: async () => { await store.restore(text, preview); showToast("Sicherung übernommen."); }
    });
  }, "change");
}
