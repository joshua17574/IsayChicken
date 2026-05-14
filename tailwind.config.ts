import type { Config } from "tailwindcss";

const config: Config = {
  darkMode: ["class"],
  content: [
    "./src/pages/**/*.{ts,tsx}",
    "./src/components/**/*.{ts,tsx}",
    "./src/app/**/*.{ts,tsx}",
  ],
  theme: {
    container: {
      center: true,
      padding: "2rem",
      screens: {
        "2xl": "1400px",
      },
    },
    extend: {
      fontFamily: {
        sans: [
          "InterVariable",
          "Inter",
          "ui-sans-serif",
          "system-ui",
          "-apple-system",
          "Segoe UI",
          "Roboto",
          "Helvetica Neue",
          "Arial",
          "sans-serif",
        ],
        display: [
          "Plus Jakarta Sans",
          "InterVariable",
          "Inter",
          "ui-sans-serif",
          "system-ui",
          "sans-serif",
        ],
        mono: [
          "ui-monospace",
          "SFMono-Regular",
          "Menlo",
          "Consolas",
          "monospace",
        ],
      },
      colors: {
        border: "hsl(var(--border))",
        input: "hsl(var(--input))",
        ring: "hsl(var(--ring))",
        background: "hsl(var(--background))",
        foreground: "hsl(var(--foreground))",
        primary: {
          DEFAULT: "hsl(var(--primary))",
          foreground: "hsl(var(--primary-foreground))",
        },
        secondary: {
          DEFAULT: "hsl(var(--secondary))",
          foreground: "hsl(var(--secondary-foreground))",
        },
        destructive: {
          DEFAULT: "hsl(var(--destructive))",
          foreground: "hsl(var(--destructive-foreground))",
        },
        muted: {
          DEFAULT: "hsl(var(--muted))",
          foreground: "hsl(var(--muted-foreground))",
        },
        accent: {
          DEFAULT: "hsl(var(--accent))",
          foreground: "hsl(var(--accent-foreground))",
        },
        popover: {
          DEFAULT: "hsl(var(--popover))",
          foreground: "hsl(var(--popover-foreground))",
        },
        card: {
          DEFAULT: "hsl(var(--card))",
          foreground: "hsl(var(--card-foreground))",
        },
        brand: {
          50: "#F0FDF4",
          100: "#DCFCE7",
          200: "#BBF7D0",
          300: "#86EFAC",
          400: "#4ADE80",
          500: "#22C55E",
          600: "#16A34A",
          700: "#15803D",
          800: "#166534",
          900: "#14532D",
        },
        // Warm "appetite" palette — used for accents and food-related surfaces
        crisp: {
          50: "#FFF8EC",
          100: "#FFEFCD",
          200: "#FFDD9A",
          300: "#FFC65D",
          400: "#FBA94A",
          500: "#F58A2A",
          600: "#E26B14",
          700: "#BC4F11",
          800: "#963F14",
          900: "#7A3413",
        },
        accentYellow: "#FACC15",
        accentOrange: "#FB923C",
      },
      backgroundImage: {
        "brand-radial":
          "radial-gradient(circle at 20% 0%, rgba(74,222,128,0.18), transparent 55%), radial-gradient(circle at 100% 100%, rgba(251,146,60,0.18), transparent 50%)",
        "grid-soft":
          "linear-gradient(to right, rgba(15,23,42,0.045) 1px, transparent 1px), linear-gradient(to bottom, rgba(15,23,42,0.045) 1px, transparent 1px)",
        "dots-soft":
          "radial-gradient(rgba(15,23,42,0.06) 1px, transparent 1px)",
        "shimmer":
          "linear-gradient(90deg, transparent, rgba(255,255,255,0.55), transparent)",
      },
      backgroundSize: {
        "grid-24": "24px 24px",
        "dots-18": "18px 18px",
      },
      boxShadow: {
        soft: "0 1px 2px rgba(15,23,42,0.04), 0 8px 24px -12px rgba(15,23,42,0.08)",
        "soft-lg":
          "0 2px 4px rgba(15,23,42,0.04), 0 20px 40px -16px rgba(15,23,42,0.18)",
        "brand-glow":
          "0 10px 30px -10px rgba(22,163,74,0.45), 0 6px 14px -6px rgba(22,163,74,0.35)",
        "amber-glow":
          "0 10px 30px -10px rgba(245,158,11,0.55), 0 6px 14px -6px rgba(245,158,11,0.4)",
        "rose-glow":
          "0 10px 30px -10px rgba(244,63,94,0.45), 0 6px 14px -6px rgba(244,63,94,0.35)",
        "inner-soft":
          "inset 0 1px 0 rgba(255,255,255,0.6), inset 0 -1px 0 rgba(15,23,42,0.04)",
      },
      borderRadius: {
        lg: "var(--radius)",
        md: "calc(var(--radius) - 2px)",
        sm: "calc(var(--radius) - 4px)",
        "2xl": "1.25rem",
        "3xl": "1.75rem",
      },
      keyframes: {
        "accordion-down": {
          from: { height: "0" },
          to: { height: "var(--radix-accordion-content-height)" },
        },
        "accordion-up": {
          from: { height: "var(--radix-accordion-content-height)" },
          to: { height: "0" },
        },
        "fade-in": {
          from: { opacity: "0", transform: "translateY(4px)" },
          to: { opacity: "1", transform: "translateY(0)" },
        },
        "slide-up": {
          from: { opacity: "0", transform: "translateY(12px)" },
          to: { opacity: "1", transform: "translateY(0)" },
        },
        "gradient-x": {
          "0%, 100%": { backgroundPosition: "0% 50%" },
          "50%": { backgroundPosition: "100% 50%" },
        },
        float: {
          "0%, 100%": { transform: "translateY(0px)" },
          "50%": { transform: "translateY(-6px)" },
        },
        "spin-slow": {
          to: { transform: "rotate(360deg)" },
        },
        "shimmer-slide": {
          "100%": { transform: "translateX(100%)" },
        },
      },
      animation: {
        "accordion-down": "accordion-down 0.2s ease-out",
        "accordion-up": "accordion-up 0.2s ease-out",
        "fade-in": "fade-in 360ms cubic-bezier(0.16, 1, 0.3, 1)",
        "slide-up": "slide-up 420ms cubic-bezier(0.16, 1, 0.3, 1) both",
        "gradient-x": "gradient-x 8s ease infinite",
        float: "float 5s ease-in-out infinite",
        "spin-slow": "spin-slow 22s linear infinite",
        "shimmer-slide": "shimmer-slide 2s infinite",
      },
    },
  },
  plugins: [require("tailwindcss-animate")],
};

export default config;
