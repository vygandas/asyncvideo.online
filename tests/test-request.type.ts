export type TestRequest = (
  path: string,
  method?: string,
  auth?: string,
  data?: unknown,
  status?: number,
) => Promise<Response>
