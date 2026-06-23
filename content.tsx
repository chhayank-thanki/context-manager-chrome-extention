import { StrictMode } from "react";
import { createRoot, type Root } from "react-dom/client";
import { App } from "../components/App";
import { createContextTracker, type ContextSnapshot } from "../lib/contextTracker";
import tailwindCss from "../assets/tailwind.css?inline";

declare function defineContentScript(config: any): any;

type ControlMessage =
  | {
      type: "TOGGLE_ASSISTANT_PANEL";
    }
  | {
      type: "OPEN_ASSISTANT_PANEL";
    }
  | {
      type: "CLOSE_ASSISTANT_PANEL";
    };

export default defineContentScript({
  matches: ["https://claude.ai/*", "https://chatgpt.com/*"],
  runAt: "document_idle",
  main() {
    let mounted = false;
    let host: HTMLDivElement | null = null;
    let root: Root | null = null;
    let currentUrl = window.location.href;

    const tracker = createContextTracker();
    tracker.start();
    const getContextSnapshot = (): ContextSnapshot => tracker.getSnapshot();

    const mountPanel = () => {
      if (mounted) return;
      mounted = true;

      host = document.createElement("div");
      host.id = "galaxy-context-root";
      host.style.all = "initial";
      host.style.position = "fixed";
      host.style.inset = "0";
      host.style.pointerEvents = "none";
      host.style.zIndex = "2147483647";

      const shadowRoot = host.attachShadow({ mode: "open" });
      const style = document.createElement("style");
      style.textContent = tailwindCss;
      shadowRoot.appendChild(style);

      const appContainer = document.createElement("div");
      appContainer.style.pointerEvents = "auto";
      shadowRoot.appendChild(appContainer);

      (document.documentElement || document.body).appendChild(host);

      root = createRoot(appContainer);
      root.render(
        <StrictMode>
          <App onClose={unmountPanel} getContextSnapshot={getContextSnapshot} />
        </StrictMode>,
      );
    };

    const unmountPanel = () => {
      if (!mounted) return;
      mounted = false;

      root?.unmount();
      root = null;

      host?.remove();
      host = null;
    };

    const runtime = (globalThis as any).browser?.runtime ?? (globalThis as any).chrome?.runtime;

    const handleMessage = (message: ControlMessage) => {
      if (message?.type === "TOGGLE_ASSISTANT_PANEL") {
        if (mounted) {
          unmountPanel();
        } else {
          mountPanel();
        }
      }

      if (message?.type === "OPEN_ASSISTANT_PANEL") {
        mountPanel();
      }

      if (message?.type === "CLOSE_ASSISTANT_PANEL") {
        unmountPanel();
      }
    };

    runtime?.onMessage?.addListener(handleMessage);

    const urlPollId = window.setInterval(() => {
      if (window.location.href === currentUrl) return;
      currentUrl = window.location.href;
      tracker.reset();
    }, 2000);

    return () => {
      runtime?.onMessage?.removeListener(handleMessage);
      window.clearInterval(urlPollId);
      tracker.stop();
      unmountPanel();
    };
  },
});
