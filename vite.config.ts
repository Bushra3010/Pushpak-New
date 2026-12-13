import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

// GitHub Pages serves from /Pushpak-New/; Netlify (NETLIFY=true) serves from the root.
export default defineConfig({ plugins: [react()], base: process.env.NETLIFY ? '/' : '/Pushpak-New/', server: { port: 5173 } });
