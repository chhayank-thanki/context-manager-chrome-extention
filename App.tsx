import { useEffect, useState, type CSSProperties } from "react";
import { Check, Clipboard, Download } from "lucide-react";
import type { ContextSnapshot } from "../lib/contextTracker";
import { buildCapsuleJSON, triggerDownload } from "../lib/contextExporter";
import { detectAttachmentsFromPage } from "../lib/attachments";
import { ocrImageUrl, extractHighlights } from "../lib/ocr";
import { DraggablePanel } from "./DraggablePanel";

type AppProps = {
  onClose: () => void;
  getContextSnapshot: () => ContextSnapshot;
};

type ThemeMode = "light" | "dark";

type StoredSettings = {
  themeMode: ThemeMode;
};

const extensionApi: any = (globalThis as any).browser ?? (globalThis as any).chrome;

type ThemeColors = {
  panel: string;
  surface: string;
  border: string;
  header: string;
  text: string;
  secondary: string;
  accent: string;
  placeholder: string;
  badgeNeutral: string;
  hover: string;
  closeHover: string;
  shadow: string;
};

const themePalettes: Record<ThemeMode, ThemeColors> = {
  light: {
    panel: "#FAFAF8",
    surface: "#FFFFFF",
    border: "#E5E3DC",
    header: "#F0EDE6",
    text: "#1A1A17",
    secondary: "#6B6860",
    accent: "#C15F3C",
    placeholder: "#B1ADA1",
    badgeNeutral: "#F1EFE8",
    hover: "#E5E3DC",
    closeHover: "#FFDDD5",
    shadow: "0 4px 24px rgba(0,0,0,0.08), 0 1px 4px rgba(0,0,0,0.04)",
  },
  dark: {
    panel: "#1E1D1A",
    surface: "#282620",
    border: "#3B3830",
    header: "#2F2B24",
    text: "#F4F1EA",
    secondary: "#B9B1A3",
    accent: "#D97852",
    placeholder: "#817A6E",
    badgeNeutral: "#39352D",
    hover: "#3B3830",
    closeHover: "#4A2C25",
    shadow: "0 4px 24px rgba(0,0,0,0.35), 0 1px 4px rgba(0,0,0,0.28)",
  },
};

const buttonBase: CSSProperties = {
  border: 0,
  borderRadius: 8,
  padding: "9px 12px",
  fontSize: 13,
  fontWeight: 500,
  fontFamily: '-apple-system, "Segoe UI", sans-serif',
  cursor: "pointer",
  display: "inline-flex",
  alignItems: "center",
  justifyContent: "center",
  gap: 7,
  transition: "background 160ms ease, border-color 160ms ease",
  minWidth: 0,
};

const storageGet = async (): Promise<StoredSettings> =>
  new Promise((resolve) => {
    extensionApi?.storage?.local?.get(["themeMode"], (value: Partial<StoredSettings>) => {
      resolve({
        themeMode: value?.themeMode === "dark" ? "dark" : "light",
      });
    });
  });

const storageSet = async (settings: StoredSettings): Promise<void> =>
  new Promise((resolve) => {
    extensionApi?.storage?.local?.set(settings, () => resolve());
  });

const formatRelativeTime = (timestamp: number): string => {
  const seconds = Math.max(0, Math.floor((Date.now() - timestamp) / 1000));
  if (seconds < 60) return `${seconds}s`;
  const minutes = Math.floor(seconds / 60);
  if (minutes < 60) return `${minutes}m`;
  const hours = Math.floor(minutes / 60);
  return `${hours}h`;
};

export function App({ onClose, getContextSnapshot }: AppProps) {
  const [contextSnapshot, setContextSnapshot] = useState<ContextSnapshot | null>(null);
  const [copyContextDone, setCopyContextDone] = useState(false);
  const [collapsed, setCollapsed] = useState(false);
  const [settingsLoaded, setSettingsLoaded] = useState(false);
  const [settings, setSettings] = useState<StoredSettings>({ themeMode: "light" });
  const [processing, setProcessing] = useState(false);

  useEffect(() => {
    storageGet().then((stored) => {
      setSettings(stored);
      setSettingsLoaded(true);
    });
  }, []);

  useEffect(() => {
    const refresh = () => setContextSnapshot(getContextSnapshot());
    refresh();
    const id = window.setInterval(refresh, 4000);
    return () => window.clearInterval(id);
  }, [getContextSnapshot]);

  useEffect(() => {
    if (!settingsLoaded) return;
    storageSet(settings);
  }, [settings, settingsLoaded]);

  const colors = themePalettes[settings.themeMode];
  const secondaryButtonStyle: CSSProperties = {
    ...buttonBase,
    flex: 1,
    background: colors.surface,
    border: `1px solid ${colors.border}`,
    color: colors.text,
  };

  return (
    <DraggablePanel
      collapsed={collapsed}
      themeMode={settings.themeMode}
      theme={colors}
      onToggleCollapse={() => setCollapsed((value) => !value)}
      onToggleTheme={() => setSettings((current) => ({ ...current, themeMode: current.themeMode === "dark" ? "light" : "dark" }))}
      onClose={onClose}
    >
      <ContextTab
        snapshot={contextSnapshot}
        colors={colors}
        secondaryButtonStyle={secondaryButtonStyle}
        copyContextDone={copyContextDone}
        setCopyContextDone={setCopyContextDone}
        processing={processing}
        setProcessing={setProcessing}
      />
    </DraggablePanel>
  );
}

function ContextTab({
  snapshot,
  colors,
  secondaryButtonStyle,
  copyContextDone,
  setCopyContextDone,
  processing,
  setProcessing,
}: {
  snapshot: ContextSnapshot | null;
  colors: ThemeColors;
  secondaryButtonStyle: CSSProperties;
  copyContextDone: boolean;
  setCopyContextDone: (value: boolean) => void;
  processing: boolean;
  setProcessing: (v: boolean) => void;
}) {
  const [formatting] = useState(false);

  const handleCopyContext = async () => {
    if (!snapshot) return;
    setProcessing(true);
    try {
      const found = detectAttachmentsFromPage();
      const toProcess = found.slice(0, 3);
      const enriched = await Promise.all(
        toProcess.map(async (a) => {
          try {
            const ocr = await ocrImageUrl(a.url);
            const highlights = extractHighlights(ocr.text);
            return { ...a, ocrText: ocr.text, highlights };
          } catch (err) {
            console.warn("OCR failed for", a.url, err);
            return a;
          }
        }),
      );

      const json = await buildCapsuleJSON(snapshot, enriched as any);
      await navigator.clipboard.writeText(json);
      setCopyContextDone(true);
      window.setTimeout(() => setCopyContextDone(false), 2000);
    } finally {
      setProcessing(false);
    }
  };

  const handleDownloadContext = async () => {
    if (!snapshot) return;
    setProcessing(true);
    try {
      const found = detectAttachmentsFromPage();
      const toProcess = found.slice(0, 5);
      const enriched = await Promise.all(
        toProcess.map(async (a) => {
          try {
            const ocr = await ocrImageUrl(a.url);
            const highlights = extractHighlights(ocr.text);
            return { ...a, ocrText: ocr.text, highlights };
          } catch (err) {
            console.warn("OCR failed for", a.url, err);
            return a;
          }
        }),
      );

      const json = await buildCapsuleJSON(snapshot, enriched as any);
      triggerDownload(json);
    } finally {
      setProcessing(false);
    }
  };

  if (!snapshot || snapshot.messageCount === 0) {
    return (
      <div style={{ display: "grid", gap: 12 }}>
        <div style={{ padding: "24px 12px", textAlign: "center", color: colors.secondary, fontSize: 12, lineHeight: 1.5 }}>
          No messages tracked yet. Start chatting and Galaxy will build context automatically.
        </div>
      </div>
    );
  }

  const domainLabel = snapshot.detectedDomain ? snapshot.detectedDomain[0].toUpperCase() + snapshot.detectedDomain.slice(1) : null;

  return (
    <div style={{ display: "grid", gap: 12 }}>
      <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr 1fr", gap: 8 }}>
        {[
          ["Messages", snapshot.messageCount],
          ["Decisions", snapshot.keyDecisions.length],
          ["Constraints", snapshot.constraints.length],
        ].map(([label, value]) => (
          <div key={label} style={{ border: `1px solid ${colors.border}`, borderRadius: 8, padding: 8, textAlign: "center", background: colors.surface }}>
            <div style={{ fontSize: 20, fontFamily: "monospace", color: colors.text }}>{value}</div>
            <div style={{ fontSize: 10, textTransform: "uppercase", color: colors.secondary, letterSpacing: "0.02em" }}>{label}</div>
          </div>
        ))}
      </div>

      {domainLabel && (
        <div>
          <span style={{ background: colors.badgeNeutral, color: colors.secondary, borderRadius: 20, padding: "2px 10px", fontSize: 11 }}>{domainLabel}</span>
        </div>
      )}

      {snapshot.keyDecisions.length > 0 && <ContextList title="Key Decisions" items={snapshot.keyDecisions} colors={colors} />}

      {snapshot.constraints.length > 0 && <ContextList title="Active Constraints" items={snapshot.constraints} colors={colors} />}

      <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 8 }}>
        <button type="button" onClick={handleCopyContext} disabled={processing} style={{ ...secondaryButtonStyle, opacity: processing ? 0.7 : 1 }}>
          {copyContextDone ? <Check size={14} /> : <Clipboard size={14} />}
          {copyContextDone ? "Copied!" : processing ? "Processing..." : "Copy JSON"}
        </button>

        <button type="button" onClick={handleDownloadContext} disabled={processing} style={secondaryButtonStyle}>
          <Download size={14} />
          Download JSON
        </button>
      </div>

      <footer style={{ borderTop: `1px solid ${colors.border}`, paddingTop: 10, fontSize: 11, color: colors.placeholder, lineHeight: 1.4 }}>
        Context updates as you chat - {formatRelativeTime(snapshot.lastUpdatedAt)} ago
      </footer>
    </div>
  );
}

function ContextList({ title, items, colors }: { title: string; items: string[]; colors: ThemeColors }) {
  const visibleItems = items.slice(0, 5);
  const remaining = Math.max(0, items.length - visibleItems.length);

  return (
    <section>
      <div style={{ marginBottom: 4, fontSize: 11, textTransform: "uppercase", color: colors.secondary, letterSpacing: "0.02em" }}>{title}</div>
      <div style={{ display: "grid", gap: 4 }}>
        {visibleItems.map((item) => (
          <div key={item} style={{ fontSize: 12, color: colors.text, lineHeight: 1.5 }}>- {item}</div>
        ))}
        {remaining > 0 && <div style={{ fontSize: 12, color: colors.secondary }}>...and {remaining} more</div>}
      </div>
    </section>
  );
}
