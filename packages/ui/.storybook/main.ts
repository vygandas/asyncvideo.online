import type { StorybookConfig } from '@storybook/react-vite'
import { mergeConfig } from 'vite'

const config: StorybookConfig = {
  framework: '@storybook/react-vite',
  stories: ['../src/**/*.stories.tsx'],
  viteFinal: async (base) =>
    mergeConfig(base, {
      build: {
        rolldownOptions: {
          output: {
            codeSplitting: {
              maxSize: 450_000,
              groups: [{ name: 'storybook-runtime', test: /storybook\/dist\/preview/ }],
            },
          },
        },
      },
    }),
}
export default config
