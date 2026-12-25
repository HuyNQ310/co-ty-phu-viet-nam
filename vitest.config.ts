import { cloudflareTest } from "@cloudflare/vitest-plugin";
import { configDefaults, defineConfig } from "vitest/config";

export default defineConfig({
  test: {
    projects: [
      {
        plugins: [
          cloudflareTest({
            wrangler: { configPath: "./wrangler.jsonc" },
          }),
        ],
        test: {
          name: "workers",
          include: ["src/**/*.test.ts", "test/**/*.test.ts"],
          exclude: [
            ...configDefaults.exclude,
            "e2e/**",
            "src/client/ui/player-contrast.test.ts",
          ],
        },
      },
      {
        test: {
          name: "node",
          include: ["src/client/ui/player-contrast.test.ts"],
        },
      },
    ],
  },
});
