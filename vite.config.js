import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import { devvit } from '@devvit/start/vite';

export default defineConfig({
  // devvit() must be last. Client sourcemaps are off so nothing extra ships to Reddit.
  plugins: [react(), devvit({ client: { build: { sourcemap: false, cssMinify: false } } })],
  // Inline only the two small background images so they cannot fail to load inside the post.
  build: { cssMinify: false, assetsInlineLimit: (file) => (file.endsWith('.webp') ? true : false) },
});
