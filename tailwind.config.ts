import type { Config } from "tailwindcss";

const config: Config = {
  content: [
    "./src/**/*.{js,ts,jsx,tsx,mdx}"
  ],
  theme: {
    extend: {
      colors: {
        bg: "#F7F3FD",
        sidebar: "#2D1949",
        primary: {
          DEFAULT: "#7842B8",
          dark: "#51268B"
        },
        surface: "#FFFFFF",
        lavenderSoft: "#E8DDF8",
        accent: "#D7BDF4",
        ink: {
          DEFAULT: "#21172F",
          muted: "#73667F"
        },
        line: "#E5DDEF",
        verdict: {
          failed: "#B91C1C",
          warning: "#B45309",
          compiled: "#15803D"
        }
      },
      fontFamily: {
        display: ["Playfair Display", "serif"],
        sans: ["Inter", "system-ui", "sans-serif"]
      },
      borderRadius: {
        card: "16px"
      },
      boxShadow: {
        card: "0 8px 24px -12px rgba(45,25,73,0.10)",
        pop: "0 12px 40px -16px rgba(120,66,184,0.35)"
      },
      backgroundImage: {
        "gradient-primary":
          "linear-gradient(135deg,#7842B8,#51268B)",
        "gradient-soft":
          "linear-gradient(135deg,#F7F3FD,#EADBF8)",
        "gradient-sidebar":
          "linear-gradient(180deg,#2D1949,#1A0E2B)"
      }
    }
  },
  plugins: []
};

export default config;
