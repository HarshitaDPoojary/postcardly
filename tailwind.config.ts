import type { Config } from "tailwindcss";

const config: Config = {
  content: ["./app/**/*.{ts,tsx}", "./components/**/*.{ts,tsx}"],
  // The main page is styled by app/globals.css; Tailwind's reset would change it.
  corePlugins: { preflight: false },
  theme: { extend: {} },
  plugins: [],
};

export default config;
