import type { Config } from "tailwindcss";

const config: Config = {
  content: [
    "./app/**/*.{js,ts,jsx,tsx,mdx}",
    "./components/**/*.{js,ts,jsx,tsx,mdx}",
    "./lib/**/*.{js,ts,jsx,tsx,mdx}",
    "./hooks/**/*.{js,ts,jsx,tsx,mdx}"
  ],
  darkMode: ["class", '[data-theme="dark"]'],
  theme: {
    extend: {
      colors: {
        ink: {
          50: "rgb(var(--ink-50) / <alpha-value>)",
          100: "rgb(var(--ink-100) / <alpha-value>)",
          200: "rgb(var(--ink-200) / <alpha-value>)",
          300: "rgb(var(--ink-300) / <alpha-value>)",
          400: "rgb(var(--ink-400) / <alpha-value>)",
          500: "rgb(var(--ink-500) / <alpha-value>)",
          600: "rgb(var(--ink-600) / <alpha-value>)",
          700: "rgb(var(--ink-700) / <alpha-value>)",
          800: "rgb(var(--ink-800) / <alpha-value>)",
          900: "rgb(var(--ink-900) / <alpha-value>)"
        },
        paper: {
          100: "rgb(var(--paper-100) / <alpha-value>)",
          200: "rgb(var(--paper-200) / <alpha-value>)",
          300: "rgb(var(--paper-300) / <alpha-value>)"
        },
        brass: "rgb(var(--brass) / <alpha-value>)",
        rosewood: "rgb(var(--rosewood) / <alpha-value>)",
        moss: "rgb(var(--moss) / <alpha-value>)",
        ember: "rgb(var(--ember) / <alpha-value>)",
        oxblood: "rgb(var(--oxblood) / <alpha-value>)"
      },
      fontFamily: {
        display: ["var(--font-display)", "Georgia", "serif"],
        sans: ["var(--font-sans)", "system-ui", "sans-serif"],
        mono: ["var(--font-mono)", "ui-monospace", "SFMono-Regular", "monospace"],
        hand: ["var(--font-hand)", "cursive"]
      },
      boxShadow: {
        object: "0 26px 80px rgb(38 31 24 / 0.16), 0 6px 20px rgb(38 31 24 / 0.08)",
        insetpaper: "inset 0 1px 0 rgb(255 255 255 / 0.58)",
        cassette:
          "0 30px 60px -18px rgba(24, 17, 12, 0.34), 0 12px 24px -10px rgba(24, 17, 12, 0.22), 0 2px 4px rgba(24, 17, 12, 0.14)"
      },
      transitionTimingFunction: {
        gentle: "cubic-bezier(0.22, 1, 0.36, 1)"
      }
    }
  },
  plugins: []
};

export default config;
