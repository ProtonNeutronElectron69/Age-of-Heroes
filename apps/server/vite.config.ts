import { defineConfig } from "vite";
import { gameBuild } from "../../scripts/gameBuild.mjs";

// Bundle the server and the workspace packages it uses into one file, so the
// deployed image needs nothing but Node.
export default defineConfig({
  build: {
    ssr: "src/index.ts",
    outDir: "dist",
    target: "node22",
    rollupOptions: {
      // Optional native speed-ups for ws; it works without them.
      external: ["bufferutil", "utf-8-validate"],
      output: { entryFileNames: "index.js" },
    },
  },
  ssr: {
    noExternal: true,
  },
  // The rules this server plays by: it refuses clients built from others (packages/protocol, GAME_BUILD).
  define: {
    __GAME_BUILD__: JSON.stringify(gameBuild()),
  },
});
