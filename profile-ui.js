import { MAX_PROFILE_BYTES } from "./learning-progress.js";
import { saveBackupFile } from "./platform.js";
import { errorText, locale, t } from "./i18n.js";

const $ = selector => document.querySelector(selector);

export function renderProfile(store) {
  const connected = Boolean(store.auth);
  const legacy = store.scope.startsWith("legacy:");
  $("#profile-current").textContent = connected ? store.auth.label || t("profile.private") :
    legacy ? t("profile.localLegacy", { name: store.scope.slice(7) }) : t("profile.local");
  $("#profile-guest").hidden = connected;
  $("#profile-paired").hidden = !connected;
  $("#refresh-legacy").hidden = !legacy;
  const names = store.localProfiles();
  $("#local-profile-form").hidden = !names.length;
  const selection = $("#local-profile");
  if (document.activeElement !== selection) {
    selection.replaceChildren(new Option(t("profile.guest"), ""), ...names.map(name => new Option(name, name)));
    selection.value = legacy ? store.scope.slice(7) : "";
  }
}

export function bindProfile(store, { showToast, openConfirm }) {
  let busy = false;
  let listedDevices = [];
  const bind = (selector, action, type = "click") => $(selector).addEventListener(type, async event => {
    event.preventDefault();
    if (busy) return;
    busy = true;
    const control = event.submitter || event.currentTarget;
    if (control instanceof HTMLButtonElement) control.disabled = true;
    try { await action(event); }
    catch (error) { showToast(errorText(error)); }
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
  const renderConnectedDevices = () => {
    const list = $("#connected-devices");
    if (list.hidden) return;
    const date = new Intl.DateTimeFormat(locale(), { dateStyle: "medium", timeStyle: "short" });
    list.replaceChildren(...listedDevices.map(device => {
      const item = document.createElement("li");
      item.textContent = device.current ? t("profile.thisDevice") : t("profile.connectedSince", { date: date.format(device.addedAt) });
      if (!device.current) {
        const button = document.createElement("button");
        button.type = "button";
        button.className = "secondary-button";
        button.textContent = t("profile.revoke");
        button.addEventListener("click", async () => {
          button.disabled = true;
          try { await store.revokeDevice(device.id); await listDevices(); }
          catch (error) { showToast(errorText(error)); button.disabled = false; }
        });
        item.append(button);
      }
      return item;
    }));
  };
  const listDevices = async () => {
    const { devices } = await store.listDevices();
    listedDevices = devices;
    $("#connected-devices").hidden = false;
    renderConnectedDevices();
  };
  bind("#profile-form", async () => {
    const recovery = await store.create($("#username").value, $("#include-local").checked);
    showCode(t("profile.recovery"), recovery, t("profile.recoveryGuide"));
    $("#profile-form").reset();
  }, "submit");
  bind("#local-profile-form", async () => {
    await store.useLocalProfile($("#local-profile").value);
    showToast(t("profile.opened"));
  }, "submit");
  bind("#join-form", async () => {
    await store.join($("#pairing-input").value);
    $("#join-form").reset();
    showToast(t("profile.connected"));
  }, "submit");
  bind("#pair-device", async () => {
    const { code } = await store.issueCode();
    showCode(t("profile.pair"), code, t("profile.pairingGuide"));
  });
  bind("#copy-code", async () => {
    const input = $("#pairing-code");
    input.select();
    if (navigator.clipboard) await navigator.clipboard.writeText(input.value);
    else if (!document.execCommand("copy")) { showToast(t("profile.copyManual")); return; }
    showToast(t("profile.copied"));
  });
  $("#pairing-dialog").addEventListener("close", () => { $("#pairing-code").value = ""; });
  bind("#list-devices", listDevices);
  bind("#sync-now", () => store.sync());
  bind("#refresh-legacy", async () => {
    await store.refreshLegacy();
    showToast(t("profile.legacyRefreshed"));
  });
  bind("#disconnect-profile", async () => {
    await store.disconnect();
    $("#connected-devices").hidden = true;
  });
  bind("#delete-profile", () => openConfirm({
    title: t("profile.confirmDelete"),
    message: t("profile.deleteDetail"),
    confirmLabel: t("profile.delete"),
    destructive: true,
    action: async () => {
      const remoteConfirmed = await store.deleteProfile();
      $("#connected-devices").hidden = true;
      showToast(t(remoteConfirmed ? "profile.deleted" : "profile.localDeleted"));
    }
  }));
  bind("#export-progress", () => saveBackupFile(
    `${t("profile.backupName")}-${new Date().toISOString().slice(0, 10)}.json`, store.exportData(), t("profile.shareTitle")
  ));
  bind("#restore-progress", () => $("#restore-file").click());
  bind("#restore-file", async event => {
    const [file] = event.currentTarget.files;
    event.currentTarget.value = "";
    if (!file) return;
    if (file.size > MAX_PROFILE_BYTES * 2) { showToast(t("error.backupTooLarge")); return; }
    const text = await file.text();
    const preview = store.inspectBackup(text);
    const { totals, bookmarks, examHistory } = preview.summary;
    openConfirm({
      title: t("profile.confirmRestore"),
      message: t("profile.restoreDetail", { answers: totals.answered, exams: examHistory.length, bookmarks: bookmarks.size }),
      confirmLabel: t("profile.restoreAction"),
      action: async () => { await store.restore(text, preview); showToast(t("profile.restored")); }
    });
  }, "change");
  return renderConnectedDevices;
}
