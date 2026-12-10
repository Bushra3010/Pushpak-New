import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

// base must match the GitHub Pages repo path: https://<user>.github.io/Pushpak-New/
export default defineConfig({ plugins: [react()], base: '/Pushpak-New/', server: { port: 5173 } });
