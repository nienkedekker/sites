import { defineConfig, envField, fontProviders } from "astro/config";
import react from "@astrojs/react";
import vercel from "@astrojs/vercel";
import tailwindcss from "@tailwindcss/vite";
import markdownNegotiation from "./src/integrations/markdown-negotiation.ts";

export default defineConfig({
  site: "https://nienke.dev",
  adapter: vercel(),
  redirects: {
    "/guestbook": "/",
  },
  env: {
    schema: {
      KV_REST_API_URL: envField.string({ context: "server", access: "secret" }),
      KV_REST_API_TOKEN: envField.string({
        context: "server",
        access: "secret",
      }),
      WANIKANI_KEY: envField.string({
        context: "server",
        access: "secret",
        optional: true,
      }),
    },
  },
  prefetch: {
    prefetchAll: true,
    defaultStrategy: "viewport",
  },
  fonts: [
    {
      provider: fontProviders.google(),
      name: "Inter",
      cssVariable: "--font-inter-family",
      weights: ["400 700"],
      styles: ["normal"],
      fallbacks: ["ui-sans-serif", "system-ui", "sans-serif"],
      options: { experimental: { variableAxis: { opsz: [["14", "32"]] } } },
    },
    {
      provider: fontProviders.google(),
      name: "Geist",
      cssVariable: "--font-geist-family",
      weights: [500],
      styles: ["normal"],
      fallbacks: ["ui-sans-serif", "system-ui", "sans-serif"],
    },
    {
      provider: fontProviders.google(),
      name: "Geist Mono",
      cssVariable: "--font-geist-mono-family",
      weights: [400, 500],
      styles: ["normal"],
      fallbacks: ["ui-monospace", "monospace"],
    },
    {
      provider: fontProviders.google(),
      name: "Instrument Serif",
      cssVariable: "--font-instrument-serif-family",
      weights: [400],
      styles: ["normal", "italic"],
      fallbacks: ["serif"],
    },
  ],
  integrations: [react(), markdownNegotiation()],
  vite: {
    plugins: [tailwindcss()],
  },
});
