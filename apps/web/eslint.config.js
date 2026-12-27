//  @ts-check

import { tanStackConfig } from '@repo/eslint-config/tanstack';

/** @type {import("eslint").Linter.Config[]} */
export default [
  { ignores: ['.output/**', 'public/**'] },
  ...tanStackConfig,
  {
    files: ['src/routes/**'],
    rules: {
      'no-restricted-imports': [
        'error',
        {
          paths: [
            {
              name: 'convex/react',
              message:
                "Sample-data mode has no Convex provider, so these hooks crash there. Use the area's data hook, such as recipeStore."
            }
          ]
        }
      ]
    }
  }
];
