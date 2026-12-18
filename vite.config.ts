import { existsSync, readdirSync, readFileSync } from "node:fs";
import { join, resolve } from "node:path";
import { cloudflare } from "@cloudflare/vite-plugin";
import react from "@vitejs/plugin-react";
import type { Plugin } from "vite";
import { defineConfig } from "vite";

function mediapipeWasmPlugin(): Plugin {
  const wasmDir = resolve(
    import.meta.dirname,
    "node_modules/@mediapipe/tasks-vision/wasm",
  );

  function mimeType(fileName: string): string {
    if (fileName.endsWith(".wasm")) return "application/wasm";
    if (fileName.endsWith(".js"))
      return "application/javascript; charset=utf-8";
    return "application/octet-stream";
  }

  return {
    name: "mediapipe-wasm-self-hosted",
    configureServer(server) {
      server.middlewares.use("/ai/wasm", (req, res, next) => {
        const cleanUrl = (req.url ?? "").split("?")[0] ?? "";
        const fileName = cleanUrl.replace(/^\/+/, "");
        if (
          !fileName ||
          fileName.includes("/") ||
          fileName.includes("\\") ||
          fileName.includes("..") ||
          (!fileName.endsWith(".js") && !fileName.endsWith(".wasm"))
        ) {
          next();
          return;
        }
        const filePath = join(wasmDir, fileName);
        if (!existsSync(filePath)) {
          next();
          return;
        }
        res.statusCode = 200;
        res.setHeader("Content-Type", mimeType(fileName));
        res.setHeader("Cache-Control", "public, max-age=604800, immutable");
        res.end(readFileSync(filePath));
      });
    },
    generateBundle() {
      if (this.environment?.name !== "client") return;
      if (!existsSync(wasmDir)) return;
      for (const fileName of readdirSync(wasmDir)) {
        if (!fileName.endsWith(".js") && !fileName.endsWith(".wasm")) continue;
        this.emitFile({
          type: "asset",
          fileName: `ai/wasm/${fileName}`,
          source: readFileSync(join(wasmDir, fileName)),
        });
      }
    },
  };
}

export default defineConfig({
  plugins: [react(), cloudflare(), mediapipeWasmPlugin()],
});
