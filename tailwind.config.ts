import type { Config } from "tailwindcss";

export default {
  content: [
    "./components/**/*.{ts,tsx}",
    "./entrypoints/**/*.{ts,tsx}",
    "./lib/**/*.{ts,tsx}",
    "./assets/**/*.{css}",
  ],
  theme: {
    extend: {
      boxShadow: {
        glass:
          "0 32px 64px rgba(0,0,0,0.6), 0 8px 32px rgba(0,0,0,0.4), inset 0 1px 0 rgba(255,255,255,0.07), inset 0 -1px 0 rgba(0,0,0,0.25)",
        "glass-soft":
          "0 12px 30px rgba(0,0,0,0.28), inset 0 1px 0 rgba(255,255,255,0.04)",
        glow: "0 3px 14px rgba(13,148,136,0.3)",
        "glow-strong": "0 10px 24px rgba(13,148,136,0.36)",
      },
      colors: {
        panel: {
          ink: "#E2E8F0",
          soft: "rgba(148,163,184,0.78)",
          muted: "rgba(148,163,184,0.65)",
          faint: "rgba(148,163,184,0.4)",
          line: "rgba(255,255,255,0.08)",
          accent: "#5EEAD4",
          teal: "#0D9488",
          cyan: "#0891B2",
          violet: "#C4B5FD",
          success: "#6EE7B7",
          danger: "#FCA5A5",
        },
      },
      backdropBlur: {
        xl: "28px",
      },
      keyframes: {
        "panel-in": {
          "0%": { opacity: "0", transform: "translateY(-10px) scale(0.975)" },
          "100%": { opacity: "1", transform: "translateY(0) scale(1)" },
        },
        "fade-slide": {
          "0%": { opacity: "0", transform: "translateY(5px)" },
          "100%": { opacity: "1", transform: "translateY(0)" },
        },
      },
      animation: {
        "panel-in": "panel-in 380ms cubic-bezier(0.16, 1, 0.3, 1)",
        "fade-slide": "fade-slide 280ms cubic-bezier(0.16, 1, 0.3, 1)",
      },
      fontFamily: {
        sans: ["\"Open Sans\"", "sans-serif"],
        display: ["\"Open Sans\"", "sans-serif"],
        mono: ["\"DM Mono\"", "monospace"],
      },
    },
  },
  plugins: [],
} satisfies Config;
