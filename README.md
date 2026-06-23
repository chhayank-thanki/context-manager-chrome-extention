# Galaxy

Galaxy is a Chrome extension that silently tracks your Claude/ChatGPT conversations and lets you export a clean "context capsule" — goals, decisions, constraints, and tasks — as JSON, ready to hand off to a new chat, a teammate, or another AI agent.

<img width="1279" height="586" alt="image" src="https://github.com/user-attachments/assets/b181427c-b93c-4d16-abc6-c0560403ed2e" />

## Why

Long AI chats build up a lot of useful context — decisions you made, constraints you set, things you still need to do — but that context is trapped inside the chat. Once you hit the context limit, switch platforms, or just want to bring a teammate up to speed, you're stuck re-explaining everything from scratch.

Galaxy watches the conversation as it happens and continuously builds a structured summary in the background. When you need it, one click turns the whole session into a portable JSON capsule.

## How it works

Galaxy runs as a floating, draggable panel injected directly into the page on claude.ai and chatgpt.com.

1. **Tracks automatically** — a `MutationObserver` watches the page DOM and reads new user/assistant messages as they appear, with platform-specific selectors for Claude and ChatGPT and a generic fallback for anything else. Page chrome (nav, sidebar, composer, buttons) is filtered out so only real conversation content is captured.
2. **Extracts structure locally** — as messages come in, Galaxy runs pattern matching against your own messages to surface key decisions ("Use Groq instead of OpenRouter") and active constraints ("Maximum 150 words", "TypeScript only") without any network call.
3. **Detects domain** — a lightweight keyword scan classifies the conversation as coding, writing, or analysis, shown as a badge in the panel.
4. **Builds a capsule on demand** — when you click Copy or Download, Galaxy assembles a `Capsule`: title, summary, goals, constraints, decisions, tasks, and any attachments. If an OpenRouter API key is configured, this heuristic draft is sent to Claude Opus to be cleaned up and tightened; if not, the heuristic version is used as-is.
5. **Reads images via OCR** — attachments detected on the page are run through Tesseract.js, and the extracted text is folded into the capsule as highlights.

## Features

- **Floating, draggable panel** — appears in the corner of the page, can be dragged anywhere, collapses to just the header, and remembers its position while you scroll
- **Live stats** — message count, decisions found, and constraints found update automatically as the conversation continues
- **Light / dark theme toggle** — a single click in the header switches the whole panel between a light theme and a dark theme tuned to match the host site, with the preference saved across sessions
- **Copy JSON / Download JSON** — export the current capsule straight to your clipboard or as a timestamped `.json` file
- **OCR on attachments** — images in the conversation are scanned for text, which is included in the exported capsule
- **Multi-platform** — works on claude.ai and chatgpt.com out of the box, with a generic fallback selector set for other chat UIs
- **No backend** — runs entirely client-side; the only network call is the optional OpenRouter request used to refine the capsule

## Capsule format

A capsule looks like this:

```json
{
  "title": "Telzio API Integration",
  "summary": "...",
  "goals": ["..."],
  "constraints": ["Use TypeScript", "No external backend"],
  "decisions": ["Use Groq instead of OpenRouter for classification"],
  "tasks": ["Add retry logic to the OCR pipeline"],
  "attachments": [],
  "sources": [{ "type": "platform", "ref": "chatgpt" }],
  "platform": "chatgpt",
  "generatedAt": 1782221131032
}
```

This is designed to be pasted directly into a new chat as a system message, attached to a ticket, or fed into another agent as starting context.

## Setup

Galaxy works immediately after install with no configuration — it tracks conversations and exports heuristic capsules out of the box.

To enable AI-refined capsules (cleaner titles, tighter summaries, better deduplication of tasks and decisions):

1. Get an API key from [OpenRouter](https://openrouter.ai)
2. Open the extension and enter the key when prompted, **or** set it via `chrome.storage.local` under the key `openRouterApiKey`
3. From then on, every Copy/Download pass runs through Claude Opus before being returned — if the request fails for any reason (no key, rate limit, network error), Galaxy automatically falls back to the local heuristic capsule, so export never breaks

## Installation (developer mode)

```bash
git clone https://github.com/<your-username>/galaxy.git
cd galaxy
npm install
npm run dev
```

This starts [WXT](https://wxt.dev) in dev mode. Load the generated `.output/chrome-mv3` folder as an unpacked extension at `chrome://extensions`.

To build a production zip:

```bash
npm run build
npm run zip
```

## Tech stack

- [WXT](https://wxt.dev) — Chrome extension framework (Manifest V3)
- React 18 + TypeScript
- Tailwind CSS
- Tesseract.js — in-browser OCR
- OpenRouter API (Claude Opus) — optional capsule refinement

## Project structure

```
entrypoints/
  background.ts        service worker
  content.tsx           injects the panel into the page
components/
  App.tsx                panel state, theme, stats grid, export actions
  DraggablePanel.tsx      drag, collapse, theme toggle, close
lib/
  contextTracker.ts       MutationObserver-based message tracking + extraction
  contextExporter.ts      capsule assembly + OpenRouter refinement
  attachments.ts          image detection on the page
  ocr.ts                  Tesseract.js wrapper
  formatter.ts            strict format-only Markdown cleanup (OpenRouter)
```

## Privacy

Conversation text is processed locally in the browser for tracking and heuristic extraction. The only outbound network calls are to OpenRouter, and only when a key is configured — used solely to refine the capsule contents you're about to export. No data is sent anywhere by default.

## License

MIT
