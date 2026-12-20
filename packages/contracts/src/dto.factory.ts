import { ValidateBy, validateSync } from 'class-validator'
import { z } from 'zod'
export const dto = <T extends z.ZodType, R extends z.ZodType>(
  title: string,
  description: string,
  schema: T,
  example: z.input<T>,
  result: R,
) => {
  class RequestDto {
    static result = result
    static schema = schema.meta({ title, description, examples: [example] })
    constructor(readonly data: unknown) {}
    static parse(input: unknown): z.output<T> {
      const [issue] = validateSync(new RequestDto(input))
      if (issue)
        throw new z.ZodError([
          { code: 'custom', path: [], message: issue.constraints?.contract || 'Invalid input' },
        ])
      return schema.parse(input)
    }
  }
  ValidateBy({
    name: 'contract',
    validator: {
      validate: (value) => schema.safeParse(value).success,
      defaultMessage: (args) => {
        const result = schema.safeParse(args?.value)
        const issue = result.error?.issues[0]
        return issue ? [...issue.path, issue.message].join(' ') : 'Invalid input'
      },
    },
  })(RequestDto.prototype, 'data')
  return RequestDto
}
