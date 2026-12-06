# Focus Mirror Guard (Chrome / Edge desktop)

The website cannot inspect other browser tabs or windows. This extension adds that capability locally, and sounds an alarm if the active tab is not one you selected or if you leave the browser window where the Focus Mirror session started.

## Install for local testing

1. Open `chrome://extensions` in Chrome or `edge://extensions` in Edge.
2. Turn on **Developer mode**.
3. Choose **Load unpacked** and select this `extension` folder.
4. Pin **Focus Mirror Guard** from the Extensions menu so its toolbar button is easy to reach.
5. Open [Focus Mirror](https://focus-mirror-fy9y.vercel.app/) and start a monitoring session.
6. Click the Focus Mirror Guard toolbar button to open its side panel.
7. Select the tabs you want to allow, then click **Start Guard**.

Focus Mirror's own session tab is allowed automatically. The extension matches each selected tab by its tab ID and original site address, so navigating an allowed YouTube tab to Instagram triggers the alarm. Selecting a tab does not allow other tabs on the same site. Closing an allowed tab removes that selection.

The guard stops when the Focus Mirror session ends. Its side panel stays available as you browse. To stop it manually, use **Stop Guard** in the panel.

## Permissions and privacy

The extension requests access to tab metadata so it can identify the selected active tab and detect tab/window changes. It does not read webpage contents. Allowed tab selections are stored locally in Chrome storage for the current browser session; no browsing data is sent to a server. Alarm audio is generated locally by an extension offscreen document. Selections are cleared when the browser restarts because Chrome tab IDs are session-specific.

This extension is for desktop Chrome/Edge. Browsers do not allow extensions to draw system-wide overlays over other phone apps; phone-wide monitoring requires a native app.
