// OpenRouter-based Markdown formatter with a strict "format-only" system prompt.
// The formatter's responsibility is to make purely presentational Markdown fixes
// (whitespace, broken lines, headings, unclosed fences) and to remove ephemeral
// tooling or operational artifacts such as "Run N commands" or CI logs.
// It MUST NOT change the semantic content of any user or assistant message.
const OPENROUTER_BASE = "https://openrouter.ai/api/v1";

import type { TrackedMessage } from "./contextTracker";

export const FORMATTER_MODEL = "anthropic/claude-opus-4.6";

const SYSTEM_PROMPT = `You are a strict Markdown formatter assistant.
You will be given a Markdown document that represents a conversation or a
context capsule extracted from a chat (it contains user messages and assistant
messages). Your ONLY task is to RETURN A CLEANED MARKDOWN DOCUMENT and NOTHING
ELSE.

Mandatory rules:
1) DO NOT CHANGE THE SEMANTIC CONTENT of any user or assistant message. Do not
   add, remove, paraphrase, summarize, expand, or complete truncated messages.
   If a message appears cut off, keep it exactly as provided; do not invent text.
2) Allowed transformations (formatting-only): normalize whitespace, fix
  paragraph line breaks, normalize heading syntax (e.g., ensure headings use
  \`#\`), close unclosed fenced code blocks by adding the closing fence WITHOUT
   modifying the contents of the code block, normalize list markers, and ensure
   code fences use triple backticks. Preserve fenced code block contents
   exactly.
3) Remove ephemeral developer/tooling instructions and logs that are clearly
   operational (examples: lines like "Run N commands", "Run the following
   commands", "To run, execute:", CI log outputs, or "Ran 5 commands"). Only
   remove lines that are purely operational and not part of the conversation's
   substantive content.
4) Preserve the ordering and labels of user and assistant messages. Do not
   change message roles or their sequence.
5) Output only the cleaned Markdown document — no explanations, no metadata,
   no JSON wrappers, and no additional commentary.

If you understand these constraints, return only the cleaned Markdown now.`.trim();

export type FormatResult = {
  formatted: string;
  model: string;
};

export const formatMarkdown = async (
  markdown: string,
  openRouterApiKey: string,
  model: string = FORMATTER_MODEL,
): Promise<FormatResult> => {
  const key = (openRouterApiKey ?? "").trim();
  if (!key) throw new Error("OpenRouter API key required");

  const res = await fetch(`${OPENROUTER_BASE}/chat/completions`, {
    method: "POST",
    headers: {
      Authorization: `Bearer ${key}`,
      "Content-Type": "application/json",
      "HTTP-Referer": "https://galaxy-extension.local",
      "X-Title": "Galaxy",
    },
    body: JSON.stringify({
      model,
      temperature: 0.0,
      max_tokens: 3000,
      messages: [
        { role: "system", content: SYSTEM_PROMPT },
        { role: "user", content: markdown },
      ],
    }),
  });

  if (!res.ok) {
    const errData = await res.json().catch(() => ({}));
    const msg = (errData as any)?.error?.message ?? res.statusText ?? "OpenRouter error";
    throw new Error(`OpenRouter ${res.status}: ${msg}`);
  }

  const data = await res.json();
  const content = data?.choices?.[0]?.message?.content;
  if (!content || typeof content !== "string") throw new Error("Empty response from OpenRouter");

  return { formatted: content.trim(), model: data?.model ?? model };
};

// Helper: format an array of tracked messages (user/assistant) by building a
// simple Markdown transcript and forwarding it to the formatter. This ensures
// the formatter sees distinct message blocks and preserves the user/assistant
// relationship.

export const formatConversationMessages = async (
  messages: TrackedMessage[],
  openRouterApiKey: string,
  model: string = FORMATTER_MODEL,
): Promise<FormatResult> => {
  const blocks = messages.map((m, idx) => {
    const label = m.role === "user" ? "User request" : "Assistant result";
    return `### ${label} ${idx + 1}\n\n${m.text}`;
  });

  const doc = [`# Conversation Transcript`, "", ...blocks].join("\n\n");
  return await formatMarkdown(doc, openRouterApiKey, model);
};
