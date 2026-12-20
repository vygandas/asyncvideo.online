import { report } from '@asyncvideo/core/report'
import { db } from '@asyncvideo/core'
import { InvalidTokenError } from '@modelcontextprotocol/sdk/server/auth/errors.js'
import { requireBearerAuth } from '@modelcontextprotocol/sdk/server/auth/middleware/bearerAuth.js'
import { McpServer } from '@modelcontextprotocol/sdk/server/mcp.js'
import { StreamableHTTPServerTransport } from '@modelcontextprotocol/sdk/server/streamableHttp.js'
import type { Express } from 'express'
import { createRemoteJWKSet, jwtVerify } from 'jose'
import { z } from 'zod'
import { origin } from './auth.service.ts'

const scope = 'videos:read'
const issuerEndpoint = (value: unknown) => {
  const url = new URL(z.url({ protocol: /^https?$/ }).parse(value))
  if (url.protocol !== 'https:' && !['127.0.0.1', 'localhost'].includes(url.hostname))
    throw Error('Use HTTPS for OAuth endpoints')
  return url
}

export const mountMcp = (server: Express) => {
  const issuer = process.env.MCP_ISSUER
  if (!issuer) return
  issuerEndpoint(issuer)
  const jwks = createRemoteJWKSet(issuerEndpoint(process.env.MCP_JWKS_URL))
  const accounts = z.record(z.string(), z.email()).parse(JSON.parse(process.env.MCP_USERS || '{}'))
  const resource = new URL('/mcp', origin)
  const metadata = '/.well-known/oauth-protected-resource/mcp'
  server.get(metadata, (_req, res) =>
    res.json({
      resource: resource.href,
      authorization_servers: [issuer],
      scopes_supported: [scope],
      bearer_methods_supported: ['header'],
    }),
  )
  const auth = requireBearerAuth({
    requiredScopes: [scope],
    resourceMetadataUrl: origin + metadata,
    expectedResource: resource,
    verifier: {
      async verifyAccessToken(token) {
        const { payload } = await jwtVerify(token, jwks, {
          issuer,
          audience: resource.href,
          algorithms: ['RS256', 'ES256'],
          requiredClaims: ['exp', 'sub', 'scope'],
        }).catch((error: unknown) => {
          if (error instanceof TypeError) report('OAuth provider unavailable', error)
          throw new InvalidTokenError('Invalid access token')
        })
        if (!payload.sub || !Object.hasOwn(accounts, payload.sub) || typeof payload.scope !== 'string')
          throw new InvalidTokenError('Unknown grant')
        const {
          rows: [account],
        } = await db.query('SELECT id FROM users WHERE email=$1 AND NOT disabled', [
          accounts[payload.sub].toLowerCase(),
        ])
        if (!account) throw new InvalidTokenError('Account unavailable')
        return {
          token,
          clientId: String(payload.client_id || payload.azp || ''),
          resource,
          expiresAt: payload.exp,
          scopes: payload.scope.split(' '),
          extra: { owner: account.id },
        }
      },
    },
  })
  server.all('/mcp', auth, async (req, res) => {
    res.set('Cache-Control', 'no-store')
    if (req.headers.origin && req.headers.origin !== origin) return res.sendStatus(403)
    if (req.method !== 'POST') return res.set('Allow', 'POST').sendStatus(405)
    const owner = req.auth!.extra!.owner
    const mcp = new McpServer({ name: 'asyncvideo', version: '0.1.0' })
    mcp.registerTool(
      'list_videos',
      {
        description: 'List your latest video titles, durations and access settings.',
        inputSchema: { limit: z.number().int().min(1).max(100).default(25) },
        annotations: { readOnlyHint: true },
      },
      async ({ limit }) => {
        const { rows: videoList } = await db.query(
          'SELECT id,title,status,duration,access,created FROM videos WHERE owner=$1 AND NOT deleted ORDER BY created DESC LIMIT $2',
          [owner, limit],
        )
        return { content: [{ type: 'text', text: JSON.stringify(videoList) }] }
      },
    )
    mcp.registerTool(
      'get_captions',
      {
        description: 'Read the WebVTT captions of one of your videos.',
        inputSchema: { id: z.uuid() },
        annotations: { readOnlyHint: true },
      },
      async ({ id }) => {
        const {
          rows: [video],
        } = await db.query(
          "SELECT captions FROM videos WHERE owner=$1 AND id=$2 AND NOT deleted AND status='ready'",
          [owner, id],
        )
        return { content: [{ type: 'text', text: video?.captions || 'Captions unavailable' }] }
      },
    )
    const transport = new StreamableHTTPServerTransport({
      sessionIdGenerator: undefined,
      enableJsonResponse: true,
    })
    res.once('close', () => void mcp.close())
    await mcp.connect(transport)
    await transport.handleRequest(req, res, req.body)
  })
}
