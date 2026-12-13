import type { Config } from "tailwindcss";
const config: Config = { content: ["./src/**/*.{js,ts,jsx,tsx,mdx}"], theme: { extend: { colors: { ink: "#090b20", gold: "#d5b36a" }, fontFamily: { display: ["Georgia", "serif"] } } }, plugins: [] };
export default config;
