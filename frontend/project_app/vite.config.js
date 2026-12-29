
import react from "@vitejs/plugin-react";
import { defineConfig, loadEnv } from "vite";
export default defineConfig(({ mode }) => ({
  plugins: [react()],
  server: {
    // host: "0.0.0.0",
    // port: 5173,
    allowedHosts: true,
    proxy: {
      "/api": {
        target:
          loadEnv(mode, process.cwd(), "").API_PROXY_TARGET ||
          "http://localhost:8000",
        changeOrigin: true,
      },
    },
  },
}));

// import { defineConfig } from "vite";
// import react from "@vitejs/plugin-react";

// export default defineConfig({
//   plugins: [react()],
//   server: {
//     host: "0.0.0.0",
//     port: 5173,
//     proxy: {
//       "/api": {
//         target: process.env.API_PROXY_TARGET || "http://backend:8000",
//         changeOrigin: true,
//       },
//     },
//   },
// });