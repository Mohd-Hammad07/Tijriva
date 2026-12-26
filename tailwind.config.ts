import type { Config } from "tailwindcss";

const config: Config = {
  content: ["./src/**/*.{js,ts,jsx,tsx,mdx}"],
  theme: {
    extend: {
      colors: {
        navy: "#172554",
        paper: "#F6F7FB",
        violet: "#5B3CC5",
        brandblue: "#356DAA",
        teal: "#0F9D91",
        tealtext: "#0B7A70",
        mint: "#2AB8AC",
        coral: "#E5364B",
        coraltext: "#C2273B",
        amber: "#F2A93B",
        line: "#D9DCEB",
        mutednavy: "#CAD3EA",
      },
      fontFamily: {
        sans: ["var(--font-sans)", "var(--font-arabic)", "sans-serif"],
        arabic: ["var(--font-arabic)", "var(--font-sans)", "sans-serif"],
        mono: ["var(--font-mono)", "monospace"],
      },
    },
  },
  plugins: [],
};
export default config;
