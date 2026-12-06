const sessionBadge = document.getElementById("session-badge");
const statusCard = document.getElementById("status-card");
const statusTitle = document.getElementById("status-title");
const statusMessage = document.getElementById("status-message");
const guardToggle = document.getElementById("guard-toggle");
const tabList = document.getElementById("tab-list");
const refreshButton = document.getElementById("refresh-tabs");

let state = null;
let currentTabs = [];

function getHost(url) {
  try {
    return new URL(url).hostname.toLowerCase().replace(/^www\./, "");
  } catch {
    return "";
  }
}

function getFocusTab() {
  return currentTabs.find((tab) => tab.id === state?.focusSessionTabId);
}

function renderStatus() {
  const focusTab = getFocusTab();
  const hasSession = Boolean(focusTab);
  sessionBadge.textContent = hasSession ? "Session active" : "Waiting for session";
  sessionBadge.classList.toggle("active", hasSession);
  guardToggle.disabled = !hasSession;
  guardToggle.textContent = state?.guardEnabled ? "Stop Guard" : "Start Guard";
  guardToggle.classList.toggle("enabled", Boolean(state?.guardEnabled));

  statusCard.classList.toggle("active", hasSession && !state?.isAway);
  statusCard.classList.toggle("away", Boolean(state?.isAway));
  if (!hasSession) {
    statusTitle.textContent = "Start a Focus Mirror session";
    statusMessage.textContent = "The guard activates only while Focus Mirror is monitoring.";
  } else if (state.isAway) {
    statusTitle.textContent = "Alarm active";
    statusMessage.textContent = state.awayReason || "Return to an allowed tab or the Focus Mirror window.";
  } else if (state.guardEnabled) {
    statusTitle.textContent = "You are on an allowed tab";
    statusMessage.textContent = "Switching to an unselected tab or another window will sound the alarm.";
  } else {
    statusTitle.textContent = "Focus session detected";
    statusMessage.textContent = "Choose allowed tabs, then start the guard.";
  }
}

async function loadState() {
  const response = await chrome.runtime.sendMessage({ type: "get-state" });
  if (response?.error) throw new Error(response.error);
  state = response;
  await loadTabs();
}

async function loadTabs() {
  if (state?.focusWindowId === null) {
    currentTabs = [];
    renderTabs();
    renderStatus();
    return;
  }
  currentTabs = await chrome.tabs.query({ windowId: state.focusWindowId });
  renderTabs();
  renderStatus();
}

function renderTabs() {
  const focusTab = getFocusTab();
  if (!focusTab) {
    tabList.innerHTML = '<p class="empty">Start a Focus Mirror session to choose tabs.</p>';
    return;
  }

  const rows = currentTabs.filter((tab) => tab.id !== state.focusSessionTabId && getHost(tab.url));
  if (!rows.length) {
    tabList.innerHTML = '<p class="empty">Open the sites you want to allow in this browser window, then refresh.</p>';
    return;
  }

  tabList.replaceChildren(...rows.map((tab) => {
    const host = getHost(tab.url);
    const allowed = state.allowedTabs.find((item) => item.id === tab.id);
    const row = document.createElement("label");
    row.className = "tab-row";

    const checkbox = document.createElement("input");
    checkbox.type = "checkbox";
    checkbox.checked = Boolean(allowed);
    checkbox.setAttribute("aria-label", `Allow ${tab.title || host}`);
    checkbox.addEventListener("change", () => updateAllowedTab(tab, checkbox.checked));

    const info = document.createElement("span");
    info.className = "tab-info";

    const title = document.createElement("span");
    title.className = "tab-title";
    title.textContent = tab.title || host;
    info.append(title);

    const hostname = document.createElement("span");
    hostname.className = "tab-host";
    hostname.textContent = host;
    info.append(hostname);

    if (allowed && allowed.host !== host) {
      const note = document.createElement("span");
      note.className = "tab-note";
      note.textContent = `This tab was allowed for ${allowed.host}; its current site is not allowed.`;
      info.append(note);
    }
    row.append(checkbox, info);
    return row;
  }));
}

async function updateAllowedTab(tab, allowed) {
  const existing = state.allowedTabs.filter((item) => item.id !== tab.id);
  if (allowed) existing.push({ id: tab.id, host: getHost(tab.url) });
  const response = await chrome.runtime.sendMessage({
    type: "set-allowed-tabs",
    allowedTabs: existing,
  });
  if (!response?.ok) throw new Error(response?.error || "Could not update allowed tabs.");
  state.allowedTabs = existing;
  renderTabs();
  renderStatus();
}

guardToggle.addEventListener("click", async () => {
  const enabled = !state.guardEnabled;
  if (enabled && !state.allowedTabs.length) {
    statusTitle.textContent = "Choose at least one allowed tab";
    statusMessage.textContent = "Select a tab above before starting Focus Guard.";
    return;
  }
  const response = await chrome.runtime.sendMessage({ type: "set-guard", enabled });
  if (!response?.ok) throw new Error(response?.error || "Could not change Focus Guard.");
  state.guardEnabled = enabled;
  await loadState();
});

refreshButton.addEventListener("click", () => {
  loadState().catch(showError);
});

chrome.storage.onChanged.addListener((changes, area) => {
  if (area === "local" || area === "session") {
    loadState().catch(showError);
  }
});

chrome.tabs.onUpdated.addListener(() => loadTabs().catch(showError));
chrome.tabs.onRemoved.addListener(() => loadTabs().catch(showError));
chrome.tabs.onActivated.addListener(() => loadTabs().catch(showError));

function showError(error) {
  statusTitle.textContent = "Focus Guard error";
  statusMessage.textContent = error.message || "An unexpected extension error occurred.";
}

loadState().catch(showError);
