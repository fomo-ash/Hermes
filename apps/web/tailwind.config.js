/** @type {import('tailwindcss').Config} */
export default {
  content: [
    "./app/**/*.{js,ts,jsx,tsx,mdx}",
    "./components/**/*.{js,ts,jsx,tsx,mdx}",
    "../../packages/ui/src/**/*.{js,ts,jsx,tsx,mdx}",
  ],
  theme: {
    extend: {
      colors: {
        "paper": "var(--paper)",
        "sheet": "var(--sheet)",
        "wash": "var(--wash)",
        "ink": "var(--ink)",
        "graphite": "var(--graphite)",
        "stone": "var(--stone)",
        "line": "var(--line)",
        "line-strong": "var(--line-strong)",
        "accent": "var(--accent)",
        "accent-ink": "var(--accent-ink)",
        "accent-wash": "var(--accent-wash)",
        "negative": "var(--negative)",
        "negative-wash": "var(--negative-wash)",
        "positive": "var(--positive)",
        "positive-wash": "var(--positive-wash)",
        "caution": "var(--caution)",
        "caution-wash": "var(--caution-wash)",
      },
    },
  },
  plugins: [],
};
