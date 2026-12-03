import type { Config } from "tailwindcss";

const config: Config = {
  darkMode: "class",
  content: [
    "./app/**/*.{ts,tsx}",
    "./components/**/*.{ts,tsx}",
    "./lib/**/*.{ts,tsx}",
  ],
  theme: {
    extend: {
      colors: {
        brand: {
          50: "#fff8df",
          100: "#fff0bb",
          200: "#ffe58d",
          300: "#ffdc70",
          400: "#ffd65e",
          500: "#ffd166",
          600: "#e9b742",
          700: "#bd8e2a",
          800: "#81621e",
          900: "#584415",
          link: "rgb(var(--brand-link) / <alpha-value>)",
        },
        coral: {
          50: "#fff2ef",
          100: "#ffe0d9",
          200: "#ffc2b8",
          300: "#ff9b8c",
          400: "#ff806f",
          500: "#f26b5b",
          600: "#dc5548",
          700: "#b8443c",
        },
        violet: {
          100: "#eae7ff",
          200: "#d2ccff",
          300: "#b5aaff",
          400: "#a296ff",
          500: "#9188f5",
          600: "#746de0",
        },
        ice: {
          100: "#dff4ff",
          300: "#9adcf7",
          400: "#72bce8",
          500: "#52a4d5",
        },
        surface: {
          DEFAULT: "rgb(var(--surface) / <alpha-value>)",
          muted: "rgb(var(--surface-muted) / <alpha-value>)",
          border: "rgb(var(--border) / <alpha-value>)",
        },
        content: {
          DEFAULT: "rgb(var(--content) / <alpha-value>)",
          muted: "rgb(var(--content-muted) / <alpha-value>)",
        },
      },
      fontFamily: {
        sans: ["var(--font-sans)", "ui-sans-serif", "system-ui", "sans-serif"],
        display: ["var(--font-display)", "ui-sans-serif", "sans-serif"],
        mono: ["var(--font-mono)", "ui-monospace", "SFMono-Regular", "monospace"],
      },
      keyframes: {
        "fade-in": {
          from: { opacity: "0", transform: "translateY(6px)" },
          to: { opacity: "1", transform: "translateY(0)" },
        },
        "slide-in": {
          from: { opacity: "0", transform: "translateX(-8px)" },
          to: { opacity: "1", transform: "translateX(0)" },
        },
        "pop-in": {
          "0%": { opacity: "0", transform: "scale(.86) translateY(8px)" },
          "65%": { opacity: "1", transform: "scale(1.035) translateY(-2px)" },
          "100%": { transform: "scale(1) translateY(0)" },
        },
      },
      animation: {
        "fade-in": "fade-in 0.3s ease-out both",
        "slide-in": "slide-in 0.22s ease-out both",
        "pop-in": "pop-in 0.35s cubic-bezier(.2,.8,.2,1) both",
      },
    },
  },
  plugins: [],
};

export default config;
