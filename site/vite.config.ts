import { defineConfig } from 'vitest/config';
import adapterNode from '@sveltejs/adapter-node';
import adapterStatic from '@sveltejs/adapter-static';
import { sentrySvelteKit } from '@sentry/sveltekit/vite';
import { sveltekit } from '@sveltejs/kit/vite';
import { vitePreprocess } from '@sveltejs/vite-plugin-svelte';
import { svelteTesting } from '@testing-library/svelte/vite';

/**
 * GitHub Pages serves static files only, so that build is a client-rendered
 * SPA: every route falls back to `404.html`, which GitHub Pages serves for
 * unknown paths. It is served at the root of jupiterp.com; set `BASE_PATH`
 * (e.g. `/Jupiterp`) only when deploying to a `<user>.github.io/<repo>` URL.
 */
const isGhPages = process.env.GH_PAGES === '1';

function pickAdapter() {
  if (isGhPages) return adapterStatic({ fallback: '404.html', strict: false });
  return adapterNode();
}

function isBasePath(value: string): value is `/${string}` {
  return value.startsWith('/') && !value.endsWith('/');
}

function getBasePath(): '' | `/${string}` {
  const basePath = process.env.BASE_PATH ?? '';
  if (!basePath) return '';
  if (!isBasePath(basePath)) throw new Error('BASE_PATH must start with "/" and must not end with "/"');
  return basePath;
}

export default defineConfig({
  plugins: [
    sentrySvelteKit({
      org: 'jupiterp',
      project: 'jupiterp',
      telemetry: false,
    }),
    sveltekit({
      preprocess: vitePreprocess(),
      adapter: pickAdapter(),
      paths: {
        base: isGhPages ? getBasePath() : '',
      },
      prerender: {
        handleHttpError: 'warn',
        // Nothing is prerendered for Pages: the SPA fallback serves every route.
        ...(isGhPages && { entries: [] }),
      },
    }),
    svelteTesting(),
  ],
  test: {
    expect: { requireAssertions: true },
    projects: [
      {
        extends: './vite.config.ts',
        test: {
          name: 'client',
          environment: 'jsdom',
          include: ['src/**/*.svelte.{test,spec}.{js,ts}'],
          exclude: ['src/lib/server/**'],
        },
      },

      {
        extends: './vite.config.ts',
        test: {
          name: 'server',
          environment: 'node',
          include: ['src/**/*.{test,spec}.{js,ts}'],
          exclude: ['src/**/*.svelte.{test,spec}.{js,ts}'],
        },
      },
    ],
  },
});
