import { defineConfig } from 'astro/config';

export default defineConfig({
  output: 'static',
  // GitHub Pages serves the site under /watchman/; the Docker image serves it at /
  base: process.env.BASE_PATH ?? '/',
  security: {
    // A <meta> with the hash of every script and style, so it also works on GitHub Pages
    csp: {
      directives: [
        "default-src 'self'",
        // blob: is the uploaded background and logo
        "img-src 'self' data: blob:",
        "font-src 'self'",
        "connect-src 'self'",
        "worker-src 'self' blob:",
        "manifest-src 'self'",
        "object-src 'none'",
        "base-uri 'self'",
        "form-action 'self'",
      ],
    },
  },
});
