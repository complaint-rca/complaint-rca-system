import { defineConfig, globalIgnores } from 'eslint/config';
import nextVitals from 'eslint-config-next/core-web-vitals';
import nextTs from 'eslint-config-next/typescript';

import { importGroups } from './eslint-import-groups.mjs';

const eslintConfig = defineConfig([
    ...nextVitals,
    ...nextTs,
    {
        files: ['**/*.{ts,tsx}'],
        plugins: { project: { rules: { 'import-groups': importGroups } } },
        rules: {
            'no-unused-vars': 'off',
            '@typescript-eslint/no-unused-vars': ['error', { argsIgnorePattern: '^_', varsIgnorePattern: '^_', ignoreRestSiblings: true }],
            '@typescript-eslint/consistent-type-imports': ['error', { prefer: 'type-imports', fixStyle: 'separate-type-imports' }],
            'import/no-duplicates': 'error',
            'import/newline-after-import': ['error', { count: 1 }],
            'import/prefer-default-export': 'off',
            'sort-imports': ['error', { ignoreDeclarationSort: true, ignoreCase: true }],
            'project/import-groups': 'error',
            'import/consistent-type-specifier-style': ['error', 'prefer-top-level'],
            'padding-line-between-statements': [
                'error',
                { blankLine: 'always', prev: 'if', next: '*' },
                { blankLine: 'always', prev: 'expression', next: 'return' },
                { blankLine: 'always', prev: '*', next: 'try' },
                { blankLine: 'always', prev: 'try', next: '*' },
                { blankLine: 'always', prev: 'block-like', next: ['const', 'let', 'var', 'return', 'throw'] },
            ],
        },
    },
    globalIgnores(['node_modules/**', 'public/**', 'test-results/**', 'playwright-report/**', 'coverage/**', '.next/**', 'out/**', 'build/**', 'next-env.d.ts']),
]);

export default eslintConfig;
