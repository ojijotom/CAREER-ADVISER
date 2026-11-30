import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";
import { VitePWA } from "vite-plugin-pwa";

export default defineConfig({
  plugins: [
    react(),

    VitePWA({
      registerType: "autoUpdate",

      includeAssets: [
        "favicon.ico",
        "apple-touch-icon.png"
      ],

      manifest: {
        name: "Career Intelligence",
        short_name: "CareerIntel",
        description:
          "AI-Based Career and Skills Gap Adviser",

        theme_color: "#102a43",
        background_color: "#ffffff",

        display: "standalone",
        orientation: "any",

        start_url: "/",
        scope: "/",

        icons: [
          {
            src: "/pwa-192x192.png",
            sizes: "192x192",
            type: "image/png"
          },
          {
            src: "/pwa-512x512.png",
            sizes: "512x512",
            type: "image/png"
          }
        ],

        screenshots: [
          {
            src: "/pwa-screenshot-desktop.png",
            sizes: "1280x720",
            type: "image/png",
            form_factor: "wide",
            label: "Career Intelligence desktop dashboard"
          },
          {
            src: "/pwa-screenshot-mobile.png",
            sizes: "720x1280",
            type: "image/png",
            label: "Career Intelligence mobile experience"
          }
        ]
      },

      workbox: {
        navigateFallback: "/index.html",

        globPatterns: [
          "**/*.{js,css,html,ico,png,svg,woff2}"
        ],

        cleanupOutdatedCaches: true
      }
    })
  ],

  server: {
    port: 5173,
    strictPort: false
  }
});

