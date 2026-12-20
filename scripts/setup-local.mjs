import { randomBytes } from 'node:crypto'
import { writeFile } from 'node:fs/promises'
const generate = () => randomBytes(24).toString('base64url')
const db = generate(),
  password = generate()
await writeFile(
  '.env',
  [
    'POSTGRES_PASSWORD=' + db,
    'DATABASE_URL=postgres://asyncvideo:' + db + '@127.0.0.1:15438/asyncvideo',
    'PUBLIC_URL=http://localhost:3080',
    'ADMIN_EMAIL=admin@example.test',
    'ADMIN_PASSWORD=' + password,
    '',
  ].join('\n'),
  { flag: 'wx', mode: 0o600 },
)
console.log(
  'Created .env with a generated initial password for admin@example.test. Run pnpm db:up then pnpm dev.',
)
