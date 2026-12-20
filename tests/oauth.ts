import { exportJWK, generateKeyPair, SignJWT } from 'jose'
import assert from 'node:assert/strict'
import { once } from 'node:events'
import { createServer } from 'node:http'

export const oauthFixture = async (email: string) => {
  const { privateKey, publicKey } = await generateKeyPair('ES256')
  const jwk = await exportJWK(publicKey)
  const provider = createServer((_, res) => res.end(JSON.stringify({ keys: [jwk] })))
  provider.listen(0, '127.0.0.1')
  await once(provider, 'listening')
  const address = provider.address()
  if (!address || typeof address === 'string') throw Error('No OAuth test port')
  const issuer = 'http://127.0.0.1:' + address.port
  return {
    env: {
      MCP_ISSUER: issuer,
      MCP_JWKS_URL: issuer + '/jwks',
      MCP_USERS: JSON.stringify({ speaker: email }),
    },
    close() {
      provider.close()
    },
    async check(origin: string) {
      const endpoint = origin + '/mcp'
      const info = await (await fetch(origin + '/.well-known/oauth-protected-resource/mcp')).json()
      assert.equal(info.resource, endpoint)
      const jwt = (scope: string, audience = endpoint) =>
        new SignJWT({ scope })
          .setProtectedHeader({ alg: 'ES256' })
          .setSubject('speaker')
          .setIssuer(issuer)
          .setAudience(audience)
          .setExpirationTime('60s')
          .sign(privateKey)
      const call = (token: string) =>
        fetch(endpoint, {
          method: 'POST',
          headers: {
            Authorization: 'Bearer ' + token,
            Accept: 'application/json, text/event-stream',
            'Content-Type': 'application/json',
          },
          body: JSON.stringify({
            jsonrpc: '2.0',
            id: 1,
            method: 'tools/call',
            params: { name: 'list_videos', arguments: {} },
          }),
        })
      assert.equal((await call('av_test')).status, 401)
      assert.equal((await call(await jwt('videos:read', origin))).status, 401)
      assert.equal((await call(await jwt('other'))).status, 403)
      const response = await call(await jwt('videos:read'))
      assert.equal(response.status, 200)
      const items = JSON.parse((await response.json()).result.content[0].text)
      assert.equal(items.length, 1)
      assert.equal(items[0].title, 'QA video')
      assert.equal(items[0].token, undefined)
    },
  }
}
