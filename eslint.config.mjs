import nextVitals from 'eslint-config-next/core-web-vitals'
import nextTs from 'eslint-config-next/typescript'
import tanstackQuery from '@tanstack/eslint-plugin-query'

const eslintConfig = [
  ...nextVitals,
  ...nextTs,
  ...tanstackQuery.configs['flat/recommended'],
  {
    ignores: [
      '.next/**',
      '.claude/**',
      'out/**',
      'build/**',
      'next-env.d.ts',
      'node_modules/**',
      'outputs/**',
      'playwright-report/**',
      'test-results/**',
      'src/migrations/**',
      'src/payload-types.ts',
      'src/payload-generated-schema.ts',
      'src/app/(payload)/admin/importMap.js',
    ],
  },
  {
    files: ['**/*.{ts,tsx}'],
    rules: {
      '@typescript-eslint/no-explicit-any': 'off',
      '@typescript-eslint/no-empty-object-type': 'warn',
      '@typescript-eslint/no-unused-vars': [
        'warn',
        {
          vars: 'all',
          args: 'after-used',
          ignoreRestSiblings: false,
          argsIgnorePattern: '^_',
          varsIgnorePattern: '^_',
          destructuredArrayIgnorePattern: '^_',
          caughtErrorsIgnorePattern: '^(_|ignore)',
        },
      ],
    },
  },
  {
    files: ['**/*.{js,jsx,mjs,ts,tsx,mts,cts}'],
    rules: {
      // New React Compiler rules added in eslint-plugin-react-hooks@7 (Next.js 16):
      // warn while existing components are migrated incrementally.
      'react-hooks/set-state-in-effect': 'warn',
      'react-hooks/set-state-in-render': 'warn',
      'react-hooks/static-components': 'warn',
      'react-hooks/refs': 'warn',
    },
  },
]

export default eslintConfig
