import type { PointerEvent as ReactPointerEvent, PropsWithChildren } from "react";
import { useEffect, useRef, useState } from "react";
import { ChevronDown, Moon, Sun, X } from "lucide-react";

type Position = {
  x: number;
  y: number;
};

type DraggablePanelProps = PropsWithChildren<{
  collapsed: boolean;
  themeMode: "light" | "dark";
  theme: {
    panel: string;
    border: string;
    header: string;
    text: string;
    secondary: string;
    hover: string;
    closeHover: string;
    accent: string;
    shadow: string;
  };
  onToggleCollapse: () => void;
  onToggleTheme: () => void;
  onClose: () => void;
}>;

const DEFAULT_WIDTH = 340;
const PANEL_MARGIN = 24;
const ESTIMATED_HEIGHT = 560;

const clamp = (value: number, min: number, max: number): number =>
  Math.min(Math.max(value, min), max);

const buttonStyle = (
  theme: DraggablePanelProps["theme"],
  active = false,
): React.CSSProperties => ({
  width: 24,
  height: 24,
  display: "inline-flex",
  alignItems: "center",
  justifyContent: "center",
  border: 0,
  borderRadius: 6,
  background: active ? theme.hover : "transparent",
  color: theme.secondary,
  cursor: "pointer",
  transition: "background 160ms ease, color 160ms ease, transform 160ms ease",
});

export function DraggablePanel({
  collapsed,
  themeMode,
  theme,
  onToggleCollapse,
  onToggleTheme,
  onClose,
  children,
}: DraggablePanelProps) {
  const panelRef = useRef<HTMLDivElement | null>(null);
  const [entered, setEntered] = useState(false);
  const [position, setPosition] = useState<Position>({
    x: Math.max(window.innerWidth - DEFAULT_WIDTH - PANEL_MARGIN, PANEL_MARGIN),
    y: Math.max(window.innerHeight - ESTIMATED_HEIGHT - PANEL_MARGIN, PANEL_MARGIN),
  });
  const dragStateRef = useRef<{
    startX: number;
    startY: number;
    originX: number;
    originY: number;
  } | null>(null);

  useEffect(() => {
    const frame = window.requestAnimationFrame(() => setEntered(true));
    return () => window.cancelAnimationFrame(frame);
  }, []);

  useEffect(() => {
    const handleResize = () => {
      const panelWidth = panelRef.current?.offsetWidth ?? DEFAULT_WIDTH;
      const panelHeight = panelRef.current?.offsetHeight ?? 120;

      setPosition((current) => ({
        x: clamp(current.x, PANEL_MARGIN, window.innerWidth - panelWidth - PANEL_MARGIN),
        y: clamp(current.y, PANEL_MARGIN, window.innerHeight - panelHeight - PANEL_MARGIN),
      }));
    };

    window.addEventListener("resize", handleResize);
    return () => window.removeEventListener("resize", handleResize);
  }, []);

  useEffect(() => {
    const handlePointerMove = (event: PointerEvent) => {
      const state = dragStateRef.current;
      const panel = panelRef.current;
      if (!state || !panel) return;

      const nextX = state.originX + (event.clientX - state.startX);
      const nextY = state.originY + (event.clientY - state.startY);

      setPosition({
        x: clamp(nextX, PANEL_MARGIN, window.innerWidth - panel.offsetWidth - PANEL_MARGIN),
        y: clamp(nextY, PANEL_MARGIN, window.innerHeight - panel.offsetHeight - PANEL_MARGIN),
      });
    };

    const handlePointerUp = () => {
      dragStateRef.current = null;
      document.body.style.userSelect = "";
    };

    window.addEventListener("pointermove", handlePointerMove);
    window.addEventListener("pointerup", handlePointerUp);

    return () => {
      window.removeEventListener("pointermove", handlePointerMove);
      window.removeEventListener("pointerup", handlePointerUp);
    };
  }, []);

  const handlePointerDown = (event: ReactPointerEvent<HTMLDivElement>) => {
    if (event.button !== 0) return;

    dragStateRef.current = {
      startX: event.clientX,
      startY: event.clientY,
      originX: position.x,
      originY: position.y,
    };

    document.body.style.userSelect = "none";
    event.currentTarget.setPointerCapture(event.pointerId);
  };

  return (
    <div
      ref={panelRef}
      style={{
        position: "fixed",
        zIndex: 2147483647,
        left: position.x,
        top: position.y,
        width: `min(${DEFAULT_WIDTH}px, calc(100vw - 32px))`,
        fontFamily: '-apple-system, "Segoe UI", sans-serif',
        color: theme.text,
        opacity: entered ? 1 : 0,
        transform: entered ? "translateY(0)" : "translateY(8px)",
        transition: "transform 200ms ease-out, opacity 200ms ease-out",
      }}
    >
      <div
        style={{
          overflow: "hidden",
          borderRadius: 16,
          border: `1px solid ${theme.border}`,
          background: theme.panel,
          boxShadow: theme.shadow,
        }}
      >
        <div
          style={{
            display: "flex",
            alignItems: "center",
            justifyContent: "space-between",
            gap: 12,
            padding: "12px 16px",
            background: theme.header,
            borderBottom: `1px solid ${theme.border}`,
          }}
        >
          <div
            onPointerDown={handlePointerDown}
            style={{
              minWidth: 0,
              flex: 1,
              cursor: "grab",
              userSelect: "none",
            }}
          >
            <div
              style={{
                fontSize: 13,
                fontWeight: 500,
                color: theme.text,
                lineHeight: 1.3,
                whiteSpace: "nowrap",
                overflow: "hidden",
                textOverflow: "ellipsis",
              }}
            >
              Galaxy Context
            </div>
          </div>

          <div style={{ display: "flex", alignItems: "center", gap: 4 }}>
            <button
              type="button"
              aria-label={themeMode === "dark" ? "Switch to light theme" : "Switch to dark theme"}
              onClick={onToggleTheme}
              style={buttonStyle(theme)}
              onMouseEnter={(event) => {
                event.currentTarget.style.background = theme.hover;
              }}
              onMouseLeave={(event) => {
                event.currentTarget.style.background = "transparent";
              }}
            >
              {themeMode === "dark" ? (
                <Sun size={15} strokeWidth={1.8} />
              ) : (
                <Moon size={15} strokeWidth={1.8} />
              )}
            </button>
            <button
              type="button"
              aria-label={collapsed ? "Expand panel" : "Collapse panel"}
              onClick={onToggleCollapse}
              style={buttonStyle(theme)}
              onMouseEnter={(event) => {
                event.currentTarget.style.background = theme.hover;
              }}
              onMouseLeave={(event) => {
                event.currentTarget.style.background = "transparent";
              }}
            >
              <ChevronDown
                size={16}
                strokeWidth={1.8}
                style={{
                  transform: collapsed ? "rotate(180deg)" : "rotate(0deg)",
                  transition: "transform 160ms ease",
                }}
              />
            </button>
            <button
              type="button"
              aria-label="Close panel"
              onClick={onClose}
              style={buttonStyle(theme)}
              onMouseEnter={(event) => {
                event.currentTarget.style.background = theme.closeHover;
                event.currentTarget.style.color = theme.accent;
              }}
              onMouseLeave={(event) => {
                event.currentTarget.style.background = "transparent";
                event.currentTarget.style.color = theme.secondary;
              }}
            >
              <X size={15} strokeWidth={1.8} />
            </button>
          </div>
        </div>

        <div
          style={{
            maxHeight: collapsed ? 0 : "min(70vh, 680px)",
            opacity: collapsed ? 0 : 1,
            overflow: "hidden",
            transition: "max-height 220ms ease, opacity 160ms ease",
          }}
        >
          <div style={{ maxHeight: "min(70vh, 680px)", overflowY: "auto", padding: 16 }}>
            {children}
          </div>
        </div>
      </div>
    </div>
  );
}
