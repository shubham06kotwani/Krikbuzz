import type { Config } from "tailwindcss";

const config: Config = {
  darkMode: "class",
  content: ["./src/**/*.{js,ts,jsx,tsx,mdx}"],
  theme: {
    extend: {
      colors: {
        brand: {
          DEFAULT: "#1d4ed8",
          deep: "#0f172a",
          bright: "#3b82f6"
        },
        saffron: {
          DEFAULT: "#f97316",
          dark: "#ea580c",
          light: "#fb923c"
        }
      }
    }
  },
  plugins: []
};

export default config;
