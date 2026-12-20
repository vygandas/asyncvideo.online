import { z } from 'zod'
import { field, uuid } from './fields.schema.ts'
import { userSchema } from './user.model.ts'
import { receivedBytes } from './video.model.ts'
export const sessionSchema = z.object({ user: userSchema.nullable() })
export const receivedSchema = z.object({ received: receivedBytes })
export const ticketSchema = z.object({
  ticket: field(z.string(), 'Ticket', 'Single-use websocket ticket.', 'example-ticket'),
})
export const issuedKeySchema = z.object({
  id: uuid,
  key: field(z.string(), 'API key', 'Device secret shown only once.', 'av_example'),
})
export const emptySchema = z.strictObject({})
export const errorSchema = z.object({
  message: field(z.string(), 'Message', 'Reason for failure.', 'Invalid input'),
})
