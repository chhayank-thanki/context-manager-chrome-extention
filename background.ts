import type { ContextSnapshot } from "../lib/contextTracker";

declare function defineBackground(fn: () => void): void;

type TogglePanelMessage = {
  type: "TOGGLE_ASSISTANT_PANEL";
};

const extensionApi: any = (globalThis as any).browser ?? (globalThis as any).chrome;

const sendMessageToTab = async (tabId: number, message: TogglePanelMessage): Promise<void> =>
  new Promise((resolve, reject) => {
    extensionApi.tabs.sendMessage(tabId, message, () => {
      const runtimeError = extensionApi.runtime?.lastError;
      if (runtimeError) {
        reject(new Error(runtimeError.message));
        return;
      }
      resolve();
    });
  });

export default defineBackground(() => {
  if (!extensionApi?.runtime) return;

  extensionApi.action?.onClicked?.addListener((tab: { id?: number }) => {
    if (!tab?.id) return;

    sendMessageToTab(tab.id, {
      type: "TOGGLE_ASSISTANT_PANEL",
    }).catch(() => {
      // Ignore tabs where the content script is not available.
    });
  });
});
