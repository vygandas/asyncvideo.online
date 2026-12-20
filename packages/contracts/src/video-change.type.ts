import type { z } from 'zod'
import type { editVideo } from './schemas.ts'
export type VideoChange = z.infer<typeof editVideo>
