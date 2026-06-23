import type { AttachmentMeta } from "./attachments";
import type { ContextSnapshot, TrackedMessage } from "./contextTracker";

export type Attachment = {
  name: string;
  url?: string;
  ocrText?: string;
  highlights?: string[];
};

export type Source = {
  type: "platform" | "message" | "attachment";
  ref?: string;
};

export type Capsule = {
  title: string;
  summary: string;
  goals: string[];
  constraints: string[];
  decisions: string[];
  tasks: string[];
  attachments: Attachment[];
  sources: Source[];
  platform: ContextSnapshot["platform"];
  generatedAt: number;
  model?: string;
};

const OPENROUTER_BASE = "https://openrouter.ai/api/v1";
const EXPORT_MODEL = "anthropic/claude-opus-4.6";
const MODEL_MESSAGE_LIMIT = 18;

const cleanWhitespace = (text: string) => (text ?? "").replace(/\s+/g, " ").trim();

const truncateAtBoundary = (text: string, max: number): string => {
  if (text.length <= max) return text;

  const slice = text.slice(0, max + 1);
  const punctuationMatches = Array.from(slice.matchAll(/[.!?](?=\s|$)/g));
  const punctuationIndex = punctuationMatches.at(-1)?.index;
  if (typeof punctuationIndex === "number" && punctuationIndex >= Math.floor(max * 0.4)) {
    return slice.slice(0, punctuationIndex + 1).trim();
  }

  const clauseMatches = Array.from(slice.matchAll(/[,;:](?=\s|$)/g));
  const clauseIndex = clauseMatches.at(-1)?.index;
  if (typeof clauseIndex === "number" && clauseIndex >= Math.floor(max * 0.5)) {
    return slice.slice(0, clauseIndex).trim();
  }

  const lastSpace = slice.lastIndexOf(" ");
  if (lastSpace >= Math.floor(max * 0.7)) return slice.slice(0, lastSpace).trim();

  return slice.trim();
};

const firstSentence = (text: string, max = 220) => {
  const cleaned = cleanWhitespace(text);
  const match = cleaned.match(/^(.+?[.!?])(?:\s|$)/);
  const out = (match?.[1] ?? cleaned).trim();
  return truncateAtBoundary(out, max);
};

const completeTaskText = (text: string): string => cleanWhitespace(text).replace(/\s*[.!?]+\s*$/, "");

const uniqueStrings = (values: string[], limit: number): string[] =>
  Array.from(new Set(values.map((value) => cleanWhitespace(value)).filter(Boolean))).slice(0, limit);

const compactItem = (text: string, max = 120): string => {
  const cleaned = cleanWhitespace(text).replace(/\s*[.!?]+\s*$/, "");
  if (cleaned.length <= max) return cleaned;

  const punctuationCut = cleaned.slice(0, max).match(/^(.+?)(?:[,:;]\s| and | but )/);
  if (punctuationCut?.[1] && punctuationCut[1].length >= 24) return punctuationCut[1].trim();

  return cleaned.slice(0, max).trim();
};

const getRecentMessages = (snapshot: ContextSnapshot, limit = MODEL_MESSAGE_LIMIT): TrackedMessage[] =>
  snapshot.messages.slice(-limit).map((message) => ({ ...message }));

const extractGoals = (snapshot: ContextSnapshot): string[] => {
  const recentUsers = snapshot.messages.filter((m) => m.role === "user").slice(-3);
  const goals = recentUsers
    .map((message) => firstSentence(message.text, 220))
    .filter((sentence) => sentence.length > 20);
  return uniqueStrings(goals, 3);
};

const extractTasks = (snapshot: ContextSnapshot): string[] => {
  const patterns =
    /\b(next|todo|follow up|task|fix|add|remove|update|implement|investigate|please|build|create|change|refactor|integrate)\b/i;
  const tasks = snapshot.messages
    .filter((message) => message.role === "user" && patterns.test(message.text) && !message.text.trim().endsWith("?"))
    .slice(-6)
    .map((message) => completeTaskText(message.text))
    .filter((task) => task.length > 20);
  return uniqueStrings(tasks, 6);
};

const sanitizeAttachment = (
  attachment: AttachmentMeta & { ocrText?: string; highlights?: string[] },
): Attachment => ({
  name: attachment.name,
  url: attachment.url,
  ocrText: attachment.ocrText,
  highlights: attachment.highlights,
});

const extractJsonObject = (text: string): string | null => {
  const start = text.indexOf("{");
  const end = text.lastIndexOf("}");
  if (start === -1 || end === -1 || end <= start) return null;
  return text.slice(start, end + 1);
};

const coerceStringArray = (value: unknown, limit: number): string[] =>
  uniqueStrings(
    Array.isArray(value) ? value.filter((item): item is string => typeof item === "string").map((item) => compactItem(item)) : [],
    limit,
  );

const getEnvOpenRouterKey = (): string => {
  const env = (import.meta as any)?.env ?? {};
  return cleanWhitespace(env.VITE_OPENROUTER_API_KEY ?? env.WXT_OPENROUTER_API_KEY ?? "");
};

const getStoredOpenRouterKey = async (): Promise<string> => {
  const extensionApi: any = (globalThis as any).browser ?? (globalThis as any).chrome;
  if (!extensionApi?.storage?.local?.get) return "";

  return await new Promise((resolve) => {
    extensionApi.storage.local.get(
      ["openRouterApiKey", "openrouterApiKey", "OPENROUTER_API_KEY"],
      (value: Record<string, string>) => {
        resolve(
          cleanWhitespace(
            value?.openRouterApiKey ?? value?.openrouterApiKey ?? value?.OPENROUTER_API_KEY ?? "",
          ),
        );
      },
    );
  });
};

const getOpenRouterApiKey = async (): Promise<string> => {
  const envKey = getEnvOpenRouterKey();
  if (envKey) return envKey.replace(/^Bearer\s+/i, "");

  const storedKey = await getStoredOpenRouterKey();
  return storedKey.replace(/^Bearer\s+/i, "");
};

const buildTranscript = (messages: TrackedMessage[]): string =>
  messages
    .map((message, index) => {
      const label = message.role === "user" ? "User" : "Assistant";
      return `## ${label} ${index + 1}\n${message.text}`;
    })
    .join("\n\n");

export const buildCapsule = (
  snapshot: ContextSnapshot,
  attachments: (AttachmentMeta & { ocrText?: string; highlights?: string[] })[] = [],
): Capsule => {
  const generatedAt = Date.now();
  const recentMessages = getRecentMessages(snapshot, 20);
  const recentUsers = recentMessages.filter((message) => message.role === "user");
  const lastUserMsg = [...recentUsers].reverse().find((message) => message.text.length > 20);
  const rawTitle = firstSentence(lastUserMsg?.text ?? "", 120);
  const title = rawTitle.length > 0 ? truncateAtBoundary(rawTitle, 80) : `${snapshot.platform} session`;

  const lastAssistant = [...recentMessages]
    .reverse()
    .find((message) => message.role === "assistant" && message.text.length > 40);
  const firstUserSentence = firstSentence(lastUserMsg?.text ?? "", 200);
  const lastAssistantSentence = firstSentence(lastAssistant?.text ?? "", 200);
  const summary = [firstUserSentence, lastAssistantSentence].filter(Boolean).join("\n\n");

  const claudeUiPattern = /claude\.ai\/images\//i;
  const cleanAttachments = attachments
    .filter((attachment) => !claudeUiPattern.test(attachment.url ?? ""))
    .map(sanitizeAttachment);

  return {
    title,
    summary,
    goals: extractGoals(snapshot),
    constraints: snapshot.constraints.slice(-10),
    decisions: snapshot.keyDecisions.slice(-10),
    tasks: extractTasks(snapshot),
    attachments: cleanAttachments,
    sources: [{ type: "platform", ref: snapshot.platform }],
    platform: snapshot.platform,
    generatedAt,
  };
};

const buildModelPrompt = (snapshot: ContextSnapshot, fallback: Capsule, recentMessages: TrackedMessage[]): string => {
  const transcript = buildTranscript(recentMessages);

  return [
    "Prepare a high-quality JSON context capsule for an assistant that must continue the latest work.",
    "Use the most recent user intent and latest assistant state more heavily than old context.",
    "Do not invent facts. If something is unknown, omit it rather than guessing.",
    "Keep the output optimized and compact. Do not paste raw chat messages into any field.",
    "Each task, goal, decision, and constraint must be a short normalized item, not a paragraph.",
    "Prefer concise phrases like 'Remove markdown file export' or 'Match Claude UI style'.",
    "Title should reflect the current topic, not the oldest topic in the session.",
    "Summary should be 2 short paragraphs max.",
    "Tasks should be action-oriented, recent, deduplicated, and each under 12 words when possible.",
    "Return JSON only with these fields:",
    '{"title":"string","summary":"string","goals":["string"],"constraints":["string"],"decisions":["string"],"tasks":["string"]}',
    "",
    `Platform: ${snapshot.platform}`,
    `Detected domain: ${snapshot.detectedDomain ?? "unknown"}`,
    "",
    "Current heuristic capsule:",
    JSON.stringify(
      {
        title: fallback.title,
        summary: fallback.summary,
        goals: fallback.goals,
        constraints: fallback.constraints,
        decisions: fallback.decisions,
        tasks: fallback.tasks,
      },
      null,
      2,
    ),
    "",
    "Recent conversation transcript:",
    transcript,
  ].join("\n");
};

const summarizeWithModel = async (
  snapshot: ContextSnapshot,
  fallback: Capsule,
  recentMessages: TrackedMessage[],
): Promise<Partial<Capsule> | null> => {
  const key = await getOpenRouterApiKey();
  if (!key) return null;

  const res = await fetch(`${OPENROUTER_BASE}/chat/completions`, {
    method: "POST",
    headers: {
      Authorization: `Bearer ${key}`,
      "Content-Type": "application/json",
      "HTTP-Referer": "https://galaxy-extension.local",
      "X-Title": "Galaxy",
    },
    body: JSON.stringify({
      model: EXPORT_MODEL,
      temperature: 0.1,
      max_tokens: 2200,
      reasoning: { enabled: true },
      messages: [
        {
          role: "system",
          content:
            "You create compact, accurate JSON context capsules from chat transcripts. Output valid JSON only.",
        },
        {
          role: "user",
          content: buildModelPrompt(snapshot, fallback, recentMessages),
        },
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
  if (typeof content !== "string" || !content.trim()) return null;

  const jsonText = extractJsonObject(content);
  if (!jsonText) return null;

  const parsed = JSON.parse(jsonText);
  return {
    title: truncateAtBoundary(cleanWhitespace(typeof parsed?.title === "string" ? parsed.title : fallback.title), 80),
    summary: cleanWhitespace(typeof parsed?.summary === "string" ? parsed.summary : fallback.summary),
    goals: coerceStringArray(parsed?.goals, 6),
    constraints: coerceStringArray(parsed?.constraints, 10),
    decisions: coerceStringArray(parsed?.decisions, 10),
    tasks: coerceStringArray(parsed?.tasks, 8),
    model: typeof data?.model === "string" ? data.model : EXPORT_MODEL,
  };
};

export const buildCapsuleJSON = async (
  snapshot: ContextSnapshot,
  attachments: (AttachmentMeta & { ocrText?: string; highlights?: string[] })[] = [],
): Promise<string> => {
  const fallback = buildCapsule(snapshot, attachments);
  const recentMessages = getRecentMessages(snapshot, MODEL_MESSAGE_LIMIT);

  try {
    const modelCapsule = await summarizeWithModel(snapshot, fallback, recentMessages);
    if (!modelCapsule) return JSON.stringify(fallback, null, 2);

    const merged: Capsule = {
      ...fallback,
      ...modelCapsule,
      title: modelCapsule.title || fallback.title,
      summary: modelCapsule.summary || fallback.summary,
      goals: modelCapsule.goals?.length ? modelCapsule.goals : fallback.goals,
      constraints: modelCapsule.constraints?.length ? modelCapsule.constraints : fallback.constraints,
      decisions: modelCapsule.decisions?.length ? modelCapsule.decisions : fallback.decisions,
      tasks: modelCapsule.tasks?.length ? modelCapsule.tasks : fallback.tasks,
    };
    return JSON.stringify(merged, null, 2);
  } catch (error) {
    console.warn("Falling back to heuristic context export", error);
    return JSON.stringify(fallback, null, 2);
  }
};

export const triggerDownload = (content: string): void => {
  const timestamp = new Date().toISOString().replace(/[:.]/g, "-");
  const blob = new Blob([content], { type: "application/json" });
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = `galaxy-context-${timestamp}.json`;
  document.body.appendChild(link);
  link.click();
  link.remove();
  URL.revokeObjectURL(url);
};
