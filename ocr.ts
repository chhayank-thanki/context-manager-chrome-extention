import { createWorker } from "tesseract.js";

export type OcrResult = {
  text: string;
  confidence: number;
};

export const ocrImageBlob = async (blob: Blob): Promise<OcrResult> => {
  const worker = await createWorker({
    logger: () => {},
  });

  try {
    await worker.load();
    await worker.loadLanguage("eng");
    await worker.initialize("eng");

    const { data } = await worker.recognize(blob as any);
    const text = (data?.text ?? "").toString();
    const confidence = typeof data?.confidence === "number" ? data.confidence : 0;
    return { text: text.trim(), confidence };
  } finally {
    try {
      await worker.terminate();
    } catch (e) {
      // ignore
    }
  }
};

export const ocrImageUrl = async (url: string): Promise<OcrResult> => {
  const res = await fetch(url);
  if (!res.ok) throw new Error(`Failed to fetch image: ${res.status}`);
  const blob = await res.blob();
  return await ocrImageBlob(blob);
};

export const extractHighlights = (text: string, maxHighlights = 3): string[] => {
  if (!text) return [];
  const lines = text
    .split(/\r?\n/)
    .map((l) => l.trim())
    .filter((l) => l.length > 20);

  if (lines.length === 0) {
    // fallback to sentence split
    const sentences = text.split(/[.!?]\s+/).map((s) => s.trim()).filter(Boolean);
    return sentences.slice(0, maxHighlights);
  }

  // pick the longest lines as highlights
  const sorted = [...lines].sort((a, b) => b.length - a.length);
  return sorted.slice(0, maxHighlights);
};
