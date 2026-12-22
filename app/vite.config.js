import { defineConfig } from "vite";
import { fileURLToPath } from "node:url";
import { viteSingleFile } from "vite-plugin-singlefile";
export default defineConfig(({ mode }) => ({
  resolve: {
    alias:
      mode === "personal"
        ? {
            "../stage-2/context/demo-data.json": fileURLToPath(
              new URL("./private/demo-data.json", import.meta.url),
            ),
          }
        : {},
  },
  base: "./",
  plugins: [viteSingleFile()],
  build: { target: "es2022" },
  server: { fs: { allow: [".", "../stage-2/context"] } },
}));
