import { defineConfig } from "vite";
import preact from "@preact/preset-vite";
import { VitePWA } from "vite-plugin-pwa";

export default defineConfig({
  base: "./",
  plugins: [
    preact(),
    VitePWA({
      // A new version downloads in the background and takes over only after the
      // game has been closed, so it never reloads in the middle of a game.
      registerType: "prompt",
      injectRegister: "auto",
      includeAssets: ["favicon.png"],
      workbox: { globPatterns: ["**/*.{js,css,html,svg,png}"] },
      manifest: {
        name: "Маджонг",
        short_name: "Маджонг",
        description: "Маджонг-пасьянс",
        lang: "ru",
        display: "standalone",
        start_url: ".",
        scope: ".",
        theme_color: "#173d33",
        background_color: "#173d33",
        icons: [
          { src: "icon-192.png", sizes: "192x192", type: "image/png" },
          { src: "icon-512.png", sizes: "512x512", type: "image/png" },
          { src: "icon-maskable-512.png", sizes: "512x512", type: "image/png", purpose: "maskable" },
        ],
      },
    }),
  ],
});
