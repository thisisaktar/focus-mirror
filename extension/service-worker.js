const SESSION_DEFAULTS = {
  focusSessionTabId: null,
  focusWindowId: null,
  isAway: false,
  awayReason: "",
};
let alertInProgress = false;

function getHost(url) {
  try {
    return new URL(url).hostname.toLowerCase().replace(/^www\./, "");
  } catch {
    return "";
  }
}

async function getState() {
  const [settings, session] = await Promise.all([
    chrome.storage.local.get({ guardEnabled: false, allowedTabs: [] }),
    chrome.storage.session.get(SESSION_DEFAULTS),
  ]);
  return { ...settings, ...session };
}

async function playAlarm() {
  const offscreenUrl = chrome.runtime.getURL("offscreen.html");
  const contexts = await chrome.runtime.getContexts({
    contextTypes: ["OFFSCREEN_DOCUMENT"],
    documentUrls: [offscreenUrl],
  });
  if (!contexts.length) {
    await chrome.offscreen.createDocument({
      url: "offscreen.html",
      reasons: ["AUDIO_PLAYBACK"],
      justification: "Play a focus alarm when the active tab or window is not allowed.",
    });
  }
  await chrome.runtime.sendMessage({ target: "offscreen", type: "play-alarm" });
}

async function markAway(reason) {
  if (alertInProgress) return;
  alertInProgress = true;
  try {
    const state = await getState();
    if (!state.guardEnabled || state.focusSessionTabId === null || state.isAway) return;

    await chrome.storage.session.set({ isAway: true, awayReason: reason });
    await chrome.action.setBadgeBackgroundColor({ color: "#dc2626" });
    await chrome.action.setBadgeText({ text: "!" });
    await playAlarm();
  } catch (error) {
    console.error("Could not play the Focus Mirror Guard alarm:", error);
  } finally {
    alertInProgress = false;
  }
}

async function markReturned() {
  const state = await getState();
  if (!state.isAway) return;

  await chrome.storage.session.set({ isAway: false, awayReason: "" });
  await chrome.action.setBadgeText({ text: "" });
}

async function checkFocusedTab() {
  const state = await getState();
  if (!state.guardEnabled || state.focusSessionTabId === null) return;

  const focusedWindow = await chrome.windows.getLastFocused();
  if (focusedWindow.id !== state.focusWindowId) {
    await markAway("You switched away from the Focus Mirror window.");
    return;
  }

  const [tab] = await chrome.tabs.query({ active: true, windowId: focusedWindow.id });
  if (!tab) {
    await markAway("No allowed focus tab is active.");
    return;
  }
  if (tab.id === state.focusSessionTabId) {
    await markReturned();
    return;
  }

  const allowed = state.allowedTabs.find((item) => item.id === tab.id);
  if (allowed && allowed.host === getHost(tab.url)) {
    await markReturned();
    return;
  }
  const host = getHost(tab.url);
  await markAway(host ? `${host} is not an allowed focus tab.` : "This tab is not an allowed focus tab.");
}

async function handleFocusSession(active, sender) {
  if (typeof sender.tab?.id !== "number") return;
  if (active) {
    await chrome.storage.session.set({
      focusSessionTabId: sender.tab.id,
      focusWindowId: sender.tab.windowId,
      isAway: false,
      awayReason: "",
    });
  } else {
    const state = await chrome.storage.session.get(SESSION_DEFAULTS);
    if (state.focusSessionTabId === sender.tab.id) {
      await chrome.storage.session.set({
        focusSessionTabId: null,
        focusWindowId: null,
        isAway: false,
        awayReason: "",
      });
      await chrome.action.setBadgeText({ text: "" });
    }
  }
}

chrome.runtime.onInstalled.addListener(() => {
  chrome.sidePanel.setPanelBehavior({ openPanelOnActionClick: true })
    .catch((error) => console.error("Could not configure the Focus Mirror Guard side panel:", error));
});

chrome.runtime.onStartup.addListener(() => {
  chrome.storage.local.set({ guardEnabled: false, allowedTabs: [] })
    .catch((error) => console.error("Could not clear previous browser tab selections:", error));
});

chrome.runtime.onMessage.addListener((message, sender, sendResponse) => {
  if (message.type === "focus-mirror-session") {
    handleFocusSession(message.active === true, sender)
      .then(() => sendResponse({ ok: true }))
      .catch((error) => sendResponse({ ok: false, error: error.message }));
    return true;
  }

  if (message.type === "get-state") {
    getState()
      .then(sendResponse)
      .catch((error) => sendResponse({ error: error.message }));
    return true;
  }

  if (message.type === "set-guard") {
    chrome.storage.local.set({ guardEnabled: message.enabled === true })
      .then(async () => {
        if (!message.enabled) await markReturned();
        else await checkFocusedTab();
        sendResponse({ ok: true });
      })
      .catch((error) => sendResponse({ ok: false, error: error.message }));
    return true;
  }

  if (message.type === "set-allowed-tabs") {
    const allowedTabs = Array.isArray(message.allowedTabs)
      ? message.allowedTabs.filter((tab) =>
        Number.isInteger(tab.id) && typeof tab.host === "string" && tab.host.length > 0
      )
      : [];
    chrome.storage.local.set({ allowedTabs })
      .then(async () => {
        await checkFocusedTab();
        sendResponse({ ok: true });
      })
      .catch((error) => sendResponse({ ok: false, error: error.message }));
    return true;
  }

  return false;
});

chrome.tabs.onActivated.addListener(() => {
  checkFocusedTab().catch((error) => console.error("Could not check the active tab:", error));
});

chrome.tabs.onUpdated.addListener((tabId, changeInfo, tab) => {
  if (tab.active && (changeInfo.url || changeInfo.status === "complete")) {
    checkFocusedTab().catch((error) => console.error("Could not check the updated tab:", error));
  }
});

chrome.tabs.onRemoved.addListener((tabId) => {
  chrome.storage.local.get({ allowedTabs: [] }).then(({ allowedTabs }) =>
    chrome.storage.local.set({ allowedTabs: allowedTabs.filter((tab) => tab.id !== tabId) })
  ).catch((error) => console.error("Could not update allowed tabs:", error));

  chrome.storage.session.get(SESSION_DEFAULTS).then(async (state) => {
    if (state.focusSessionTabId === tabId) {
      await chrome.storage.session.set({
        focusSessionTabId: null,
        focusWindowId: null,
        isAway: false,
        awayReason: "",
      });
      await chrome.action.setBadgeText({ text: "" });
    }
  }).catch((error) => console.error("Could not clear the closed focus tab:", error));
});

chrome.windows.onFocusChanged.addListener((windowId) => {
  if (windowId === chrome.windows.WINDOW_ID_NONE) {
    markAway("You switched away from the Focus Mirror browser window.")
      .catch((error) => console.error("Could not check the focused window:", error));
    return;
  }
  checkFocusedTab().catch((error) => console.error("Could not check the focused window:", error));
});
