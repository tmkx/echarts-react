import path from 'node:path';
import { defineConfig } from 'vite-plus';

export default defineConfig({
  fmt: {
    tabWidth: 2,
    trailingComma: 'all',
    singleQuote: true,
    bracketSpacing: true,
    semi: true,
    useTabs: false,
    printWidth: 120,
    arrowParens: 'avoid',
    sortImports: {
      newlinesBetween: false,
      partitionByComment: true,
    },
    ignorePatterns: [
      '.pnpm-store', //
      '.vscode',
      '**/dist',
      'cspell.json',
      'pnpm-lock.yaml',
    ],
  },
  lint: {
    options: {
      typeAware: true,
      typeCheck: true,
    },
    plugins: ['import', 'unicorn', 'typescript'],
    rules: {
      'import/no-cycle': 'error',
      'typescript/consistent-type-imports': ['error', { disallowTypeAnnotations: false }],
    },
    ignorePatterns: [
      '.pnpm-store', //
    ],
    overrides: [
      {
        files: ['**/*.stories.tsx'],
        rules: {
          'no-loss-of-precision': 'off',
          'typescript/no-base-to-string': 'off',
        },
      },
    ],
  },
  pack: {
    // Strip in-source vitest blocks from production bundles.
    define: {
      'import.meta.vitest': 'undefined',
    },
    entry: './src/index.ts',
    outDir: './dist',
    dts: true,
  },
  resolve: {
    tsconfigPaths: true,
    alias: {
      '@fanciers/echarts-react': path.resolve(import.meta.dirname, './src/index.ts'),
    },
  },
  staged: {
    '*.{js,jsx,ts,tsx,md}': 'vp check --fix',
  },
  test: {
    dir: 'tests',
    coverage: {
      include: ['src/**/*'],
    },
  },
});
