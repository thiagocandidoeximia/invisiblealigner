import type { Config } from "tailwindcss";

const config: Config = {
  darkMode: ["class"],
  content: ["./src/**/*.{ts,tsx,mdx}"],
  theme: {
    extend: {
      colors: {
        ink: { DEFAULT: "#0B0C0E", soft: "#1B1D20" },
        silver: { DEFAULT: "#C8CCD0", light: "#E8EAEC", dark: "#8A9095" },
        muted: { DEFAULT: "#5F6368", light: "#9AA0A6" },
        surface: { DEFAULT: "#111315", light: "#1A1C1F" },
      },
      fontFamily: {
        sans: ["Montserrat", "ui-sans-serif", "system-ui"],
      },
      letterSpacing: {
        wide2: "0.06em",
        tag: "0.22em",
      },
    },
  },
  plugins: [require("tailwindcss-animate")],
};

export default config;
