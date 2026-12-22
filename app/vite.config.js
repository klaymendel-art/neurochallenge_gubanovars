import { defineConfig } from "vite";
import { viteSingleFile } from "vite-plugin-singlefile";
export default defineConfig({
  base: "./",
  plugins: [viteSingleFile()],
  build: { target: "es2022" },
  server: { fs: { allow: [".", "../stage-2/context"] } },
});
