import { defineConfig, type Plugin } from 'vite';
import react from '@vitejs/plugin-react';
import { rmSync } from 'node:fs';
import { resolve } from 'node:path';

// The website offers the APK for download from public/download; the app itself must not carry a copy of it.
const dropApkFromApp: Plugin = { name: 'drop-apk-from-app', closeBundle() { rmSync(resolve(__dirname, 'dist/download'), { recursive: true, force: true }); } };

// GitHub Pages serves from /Pushpak-New/; Cloudflare Pages (CLOUDFLARE=true) and the Android app (APP=true) serve from the root.
export default defineConfig({
  plugins: [react(), ...(process.env.APP ? [dropApkFromApp] : [])],
  base: process.env.CLOUDFLARE || process.env.APP ? '/' : '/Pushpak-New/',
  server: { port: 5173 },
});
