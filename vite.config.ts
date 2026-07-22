import { defineConfig } from "vite";
import { tanstackStart } from "@tanstack/react-start/plugin/vite";
import viteReact from "@vitejs/plugin-react";
import tailwindcss from "@tailwindcss/vite";
import { nitro } from "nitro/vite";

function manualChunks(id: string) {
  if (!id.includes("node_modules")) {
    return;
  }

  if (id.includes("node_modules/react/") || id.includes("node_modules/react-dom/")) {
    return "vendor-react";
  }

  if (id.includes("node_modules/@tanstack/")) {
    return "vendor-tanstack";
  }

  if (id.includes("node_modules/@radix-ui/")) {
    return "vendor-radix";
  }

  if (
    id.includes("node_modules/recharts/") ||
    id.includes("node_modules/d3-") ||
    id.includes("node_modules/react-smooth/")
  ) {
    return "vendor-charts";
  }

  if (id.includes("node_modules/framer-motion/")) {
    return "vendor-motion";
  }

  if (
    id.includes("node_modules/react-hook-form/") ||
    id.includes("node_modules/@hookform/") ||
    id.includes("node_modules/zod/")
  ) {
    return "vendor-forms";
  }
}

export default defineConfig({
  resolve: {
    tsconfigPaths: true,
  },

  environments: {
    client: {
      build: {
        rolldownOptions: {
          output: {
            manualChunks,
          },
        },
      },
    },
  },

  plugins: [
    tanstackStart({
      server: { entry: "server" },
    }),
    nitro(),
    viteReact(),
    tailwindcss(),
  ],
});
