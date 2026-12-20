import type { z } from 'zod'
import type { upload } from './schemas.ts'
export type UploadRequest = z.infer<typeof upload>
