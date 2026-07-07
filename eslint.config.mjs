import js from '@eslint/js'
import stylistic from '@stylistic/eslint-plugin'
import tseslint from 'typescript-eslint'


export default tseslint.config(
  {
    ignores: [ 'contracts/**', 'node_modules/**', '.ponder/**', 'generated/**', 'ponder-env.d.ts' ],
  },
  js.configs.recommended,
  ...tseslint.configs.recommended,
  {
    plugins: {
      '@stylistic': stylistic,
    },
    rules: {
      '@stylistic/semi': [ 'error', 'never' ],
      '@stylistic/quotes': [ 'error', 'single', { avoidEscape: true } ],
      '@stylistic/max-len': [ 'warn', { code: 140, ignoreStrings: true, ignoreTemplateLiterals: true } ],
      '@stylistic/object-curly-spacing': [ 'error', 'always' ],
      '@stylistic/array-bracket-spacing': [ 'error', 'always' ],
      '@stylistic/comma-dangle': [ 'error', {
        arrays: 'always-multiline',
        objects: 'always-multiline',
        imports: 'always-multiline',
        exports: 'always-multiline',
        functions: 'never',
      } ],
      '@stylistic/no-multiple-empty-lines': [ 'error', { max: 2, maxBOF: 0, maxEOF: 1 } ],
      '@stylistic/no-trailing-spaces': 'warn',
      '@stylistic/indent': [ 'error', 2, { SwitchCase: 1 } ],
      'no-nested-ternary': 'error',
      '@typescript-eslint/no-unused-vars': [ 'error', { argsIgnorePattern: '^_', varsIgnorePattern: '^_' } ],
      '@typescript-eslint/no-explicit-any': 'off',
    },
  }
)
