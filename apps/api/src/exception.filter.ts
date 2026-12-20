import { report } from '@asyncvideo/core/report'
import { ArgumentsHost, Catch, ExceptionFilter, HttpException } from '@nestjs/common'
import { ZodError } from 'zod'
import type { Response } from 'express'

@Catch()
export class ApiExceptionFilter implements ExceptionFilter {
  catch(error: unknown, host: ArgumentsHost) {
    const response = host.switchToHttp().getResponse<Response>()
    if (error instanceof ZodError) {
      const first = error.issues[0]
      return response.status(400).json({ message: [...first.path, first.message].join(' ') })
    }
    if (error instanceof HttpException) {
      if (error.getStatus() >= 500) report('Server request failed', error.cause ?? error)
      return response.status(error.getStatus()).json({ message: error.message })
    }
    report('Unhandled API exception', error)
    if (response.headersSent) return response.end()
    return response.status(500).json({ message: 'Internal server error' })
  }
}
