import { z } from 'zod'
import { field, size } from './fields.schema.ts'

export const sourceKind = field(
  z.enum(['screen', 'camera', 'microphone', 'desktop']),
  'Source',
  'Unmixed recording input.',
  'screen',
)
export type SourceKind = z.infer<typeof sourceKind>
export const sourceFormat = field(
  z.enum(['webm', 'mp4', 'ogg']),
  'Container',
  'Native recording container, without transcoding.',
  'webm',
)
const source = z.strictObject({ kind: sourceKind, format: sourceFormat, size })
export const originalManifest = field(
  z
    .array(source)
    .min(1)
    .max(4)
    .refine(
      (inputList) =>
        new Set(inputList.map((item) => item.kind)).size === inputList.length &&
        inputList.some((item) => item.kind === 'screen'),
      'Include the screen once and each other source at most once',
    )
    .optional(),
  'Original sources',
  'Private files to reserve alongside the combined upload.',
  [{ kind: 'screen', format: 'webm', size: 1280000 }],
)
export const originals = field(
  z
    .array(
      source.extend({
        received: field(
          z.number().int().nonnegative(),
          'Received',
          'Bytes saved for this input.',
          1280000,
        ),
      }),
    )
    .max(4),
  'Originals',
  'Private downloads available to the recording owner when received equals size.',
  [{ kind: 'screen', format: 'webm', size: 1280000, received: 1280000 }],
)
export type Original = z.infer<typeof originals>[number]
