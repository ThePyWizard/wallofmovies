import react from '@astrojs/react';
import { defineConfig } from 'astro/config';

// Fully static: every visitor gets the same files from the CDN, so there is no server to overload.
export default defineConfig({ output: 'static', integrations: [react()], build: { inlineStylesheets: 'auto' }, devToolbar: { enabled: false } });
