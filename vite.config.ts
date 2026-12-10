import { defineConfig, loadEnv } from "vite";

export default defineConfig(({ mode }) => {
  const env = loadEnv(mode, process.cwd(), "");
  return {
    root: "web",
    publicDir: "../public",
    server: {
      ws: {
        protocol: "wss",
        host: "multiplayer-xp.wylynko.dev",
        clientPort: 443,
      },
      allowedHosts: [
        "remote-box",
        "remote-box.wylynko.me",
        "remote-box.daggertooth-bull.ts.net",
        "multiplayer-xp.wylynko.dev",
      ],
      proxy: {
        "/supabase": {
          target: env.SUPABASE_URL,
          changeOrigin: true,
          ws: true,
          rewrite: (path) => path.replace(/^\/supabase/, ""),
        },
      },
    },
    define: {
      __SUPABASE_URL__: JSON.stringify(
        mode === "development" ? "/supabase" : env.SUPABASE_URL,
      ),
      __SUPABASE_PUBLISHABLE_KEY__: JSON.stringify(
        env.SUPABASE_PUBLISHABLE_KEY,
      ),
    },
  };
});
