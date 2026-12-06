function observeSessionState() {
  if (!document.documentElement) {
    document.addEventListener("DOMContentLoaded", observeSessionState, { once: true });
    return;
  }
  const reportSessionState = () => {
    const active = document.documentElement.dataset.focusMirrorSession === "active";
    chrome.runtime.sendMessage({ type: "focus-mirror-session", active }).catch((error) => {
      console.warn("Could not connect to Focus Mirror Guard:", error);
    });
  };

  const sessionObserver = new MutationObserver(reportSessionState);
  sessionObserver.observe(document.documentElement, {
    attributes: true,
    attributeFilter: ["data-focus-mirror-session"],
  });
  reportSessionState();
}

observeSessionState();
