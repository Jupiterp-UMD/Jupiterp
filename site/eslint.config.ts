import js from '@eslint/js';
import globals from 'globals';
import svelte from 'eslint-plugin-svelte';
import tseslint from 'typescript-eslint';
import vitest from '@vitest/eslint-plugin';
import eslintPluginPrettierRecommended from 'eslint-plugin-prettier/recommended';
import { defineConfig } from 'eslint/config';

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
    files: ['**/*.svelte', '**/*.svelte.{ts,js}', '**/*.svelte.*.{ts,js}'],
    languageOptions: {
      parserOptions: {
        tsconfigRootDir: import.meta.dirname,
        projectService: true,
        extraFileExtensions: ['.svelte'],
        parser: tseslint.parser,
      },
    },
    rules: {
      'no-undef': 'off',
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
  {
    files: ['**/*.{test,spec}.{js,ts}', '**/*.svelte.{test,spec}.{js,ts}'],
    plugins: {
      vitest,
    },
    rules: {
      ...vitest.configs.recommended.rules,
    },
    settings: {
      vitest: {
        typecheck: true,
      },
    },
    languageOptions: {
      parserOptions: {
        tsconfigRootDir: import.meta.dirname,
        projectService: true,
      },
      globals: {
        ...vitest.environments.env.globals,
      },
    },
  },
  eslintPluginPrettierRecommended,
]);
