import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";

const aiHotUserAgent =
  "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/124.0.0.0 Safari/537.36 aihot-skill/0.2.0";

export default defineConfig({
  plugins: [react()],
  server: {
    proxy: {
      "/api/aihot": {
        target: "https://aihot.virxact.com",
        changeOrigin: true,
        rewrite: (path) => path.replace(/^\/api\/aihot/, "/api/public"),
        headers: {
          "User-Agent": aiHotUserAgent,
        },
      },
    },
  },
});
