import type { Config } from "tailwindcss";

const config: Config = {
  darkMode: "class",
  content: ["./src/**/*.{js,ts,jsx,tsx,mdx}"],
  theme: {
    extend: {
      colors: {
        brand: {
          DEFAULT: "#009270",
          dark: "#007a5e",
          light: "#00b38a"
        }
      }
    }
  },
  plugins: []
};

export default config;
