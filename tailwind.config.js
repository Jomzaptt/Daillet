/** @type {import('tailwindcss').Config} */
export default {
  content: [
    "./index.html",
    "./src/**/*.{js,ts,jsx,tsx}",
  ],
  darkMode: 'class',
  theme: {
    extend: {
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
        income: {
          DEFAULT: "hsl(var(--income))",
          foreground: "hsl(var(--income-foreground))",
        },
        sidebar: {
          DEFAULT: "hsl(var(--sidebar))",
        },
        chart: {
          1: "hsl(var(--chart-1))",
          2: "hsl(var(--chart-2))",
          3: "hsl(var(--chart-3))",
          4: "hsl(var(--chart-4))",
          5: "hsl(var(--chart-5))",
          6: "hsl(var(--chart-6))",
          7: "hsl(var(--chart-7))",
          8: "hsl(var(--chart-8))",
        },
      },
      borderRadius: {
        lg: "var(--radius)",
        md: "calc(var(--radius) - 2px)",
        sm: "calc(var(--radius) - 4px)",
      },
      transitionTimingFunction: {
        out: "cubic-bezier(0.2, 0, 0, 1)",
        in: "cubic-bezier(0.4, 0, 1, 1)",
      },
      transitionDuration: {
        120: "120ms",
        200: "200ms",
        280: "280ms",
      },
      keyframes: {
        "sheet-in": {
          from: { transform: "translateY(100%)" },
          to: { transform: "none" },
        },
        "sheet-out": {
          from: { transform: "none" },
          to: { transform: "translateY(100%)" },
        },
        "pop-in": {
          from: { opacity: "0", transform: "scale(0.98)" },
          to: { opacity: "1", transform: "none" },
        },
        "pop-out": {
          from: { opacity: "1", transform: "none" },
          to: { opacity: "0", transform: "scale(0.98)" },
        },
        "fade-in": {
          from: { opacity: "0" },
          to: { opacity: "1" },
        },
        "fade-out": {
          from: { opacity: "1" },
          to: { opacity: "0" },
        },
        "slide-x": {
          from: { opacity: "0", transform: "translateX(var(--dx, 8px))" },
          to: { opacity: "1", transform: "none" },
        },
        "row-flash": {
          "0%": { backgroundColor: "hsl(var(--muted))" },
          "100%": { backgroundColor: "transparent" },
        },
        "toast-in": {
          from: { opacity: "0", transform: "translate(-50%, 8px)" },
          to: { opacity: "1", transform: "translate(-50%, 0)" },
        },
      },
      animation: {
        "sheet-in": "sheet-in 280ms cubic-bezier(0.2, 0, 0, 1)",
        "sheet-out": "sheet-out 180ms cubic-bezier(0.4, 0, 1, 1) forwards",
        "pop-in": "pop-in 180ms cubic-bezier(0.2, 0, 0, 1)",
        "pop-out": "pop-out 160ms cubic-bezier(0.4, 0, 1, 1) forwards",
        "fade-in": "fade-in 200ms cubic-bezier(0.2, 0, 0, 1)",
        "fade-out": "fade-out 160ms cubic-bezier(0.4, 0, 1, 1) forwards",
        "slide-x": "slide-x 200ms cubic-bezier(0.2, 0, 0, 1)",
        "row-flash": "row-flash 600ms cubic-bezier(0.2, 0, 0, 1)",
        "toast-in": "toast-in 200ms cubic-bezier(0.2, 0, 0, 1)",
      },
      padding: {
        safe: "env(safe-area-inset-bottom)",
      },
    },
  },
  plugins: [],
};
