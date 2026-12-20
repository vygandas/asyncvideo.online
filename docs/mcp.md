# Optional MCP integration

The NestJS API includes a read-only [MCP resource server](https://modelcontextprotocol.io/specification/latest/basic/authorization). Leave `MCP_ISSUER` unset to disable it. Recording, sharing and browser sign-in work independently.

Use your organization's OAuth authorization server. Configure an OAuth client there, including its exact callback URL. The issuer must support discovery and issue signed JWT access tokens with the following claims.

| Claim | Required value |
| --- | --- |
| `iss` | Exact `MCP_ISSUER` |
| `aud` | Public origin followed by `/mcp`, for example `https://video.example.org/mcp` |
| `scope` | A space-delimited string containing `videos:read` |
| `sub` | Stable subject previously mapped to one active Asyncvideo account |
| `exp` | Valid expiry timestamp |

Set these variables on the API. Replace the example addresses and subject before use. The key set URL is the issuer's published JWKS endpoint. Only RS256 and ES256 are accepted.

```dotenv
MCP_ISSUER=https://identity.example.org
MCP_JWKS_URL=https://identity.example.org/.well-known/jwks.json
MCP_USERS='{"issuer-subject-123":"member@example.org"}'
```

Restart the API. Configure a Streamable HTTP MCP client with the endpoint `https://video.example.org/mcp`. Metadata is available at `/.well-known/oauth-protected-resource/mcp`. The client obtains authorization from the configured issuer. The MCP server does not accept desktop keys or browser session cookies in place of OAuth tokens.

- `list_videos` returns the connected user's titles, IDs, creation dates, durations, processing states and access modes. Pass a limit from 1 to 100. The default is 25.
- `get_captions` returns WebVTT for a ready video owned by that user. It takes the video ID.

Neither tool issues a share link or changes the library. Captions and titles come from users. Treat them as data when passing them to a model.
