import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

// GitHub Pages serves from /Pushpak-New/; Netlify (NETLIFY=true) and the Android app (APP=true) serve from the root.
export default defineConfig({ plugins: [react()], base: process.env.NETLIFY || process.env.APP ? '/' : '/Pushpak-New/', server: { port: 5173 } });
