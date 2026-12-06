import js from '@eslint/js';
import globals from 'globals';
import svelte from 'eslint-plugin-svelte';
import tseslint from 'typescript-eslint';
import { defineConfig } from 'eslint/config';
// @ts-expect-error eslint-config-prettier does not currently have TypeScript declarations.
import eslintConfigPrettier from 'eslint-config-prettier';

export default defineConfig([
  {
    ignores: ['build/**', '.svelte-kit/**', 'node_modules/**', 'dist/**'],
  },
  js.configs.recommended,
  ...tseslint.configs.recommended,
  ...svelte.configs.recommended,
  {
    languageOptions: {
      ecmaVersion: 'latest',
      sourceType: 'module',
      globals: {
        ...globals.browser,
        ...globals.node,
      },
    },
  },
  {
    files: ['**/*.{svelte,svelte.ts,svelte.js}'],
    languageOptions: {
      parserOptions: {
        // Tells the TypeScript service exactly where to look for tsconfig
        tsconfigRootDir: import.meta.dirname,
        projectService: true,
        extraFileExtensions: ['.svelte'],
        parser: tseslint.parser,
      },
    },
    rules: {
      'no-undef': 'off',
      // Enforces the standard recommended order of Svelte attributes
      'svelte/sort-attributes': [
        'error',
        {
          order: [
            'this',
            'bind:this',
            'id',
            'name',
            'slot',
            '--style-props',
            ['style', 'style:'],
            'class',
            'class:',
            'ATTRIBUTE',
            ['bind:', 'on:'],
            'use:',
            ['transition:', 'in:', 'out:'],
            'animate:',
            'let:',
          ],
        },
      ],
    },
  },
  eslintConfigPrettier,
]);
