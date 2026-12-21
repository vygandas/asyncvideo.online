# Railway deployment scaffold

[railway.ts](railway.ts) describes two services using a single published image, a PostgreSQL database and a private [Railway bucket](https://docs.railway.com/storage-buckets). The API serves Next.js and NestJS on port 3080. Only the API needs a public domain. The worker starts separately and can scale horizontally. The graph uses the bucket's S3 variables for both processes.

Run **pnpm check** to validate the SDK graph locally, including the bucket references, database and worker command. The check does not provision infrastructure. The [bucket outputs](https://docs.railway.com/storage-buckets) are referenced by resource so credentials stay out of the source tree.

## Set up a deployment

1. Use the [current server image](https://github.com/vygandas/asyncvideo.online/releases/latest) (the [example](../docs/hosting.md#prebuilt-server-image) below uses v0.1.0) or a readable image you built from this repository. Use a fixed tag. In a new Railway project, set shared variables `ADMIN_EMAIL` and `ADMIN_PASSWORD` with a unique, long password. Keep them out of source control.
2. From the repository root install the workspace packages, authenticate the Railway CLI and link the intended environment. Set the image name for the configuration process.

```sh
pnpm install --frozen-lockfile
railway link
export ASYNCVIDEO_IMAGE=ghcr.io/vygandas/asyncvideo.online:v0.1.0
railway config plan
```

3. Review the project, environment and changes. Run `railway config apply` to provision the resources. The local image name must remain set for subsequent plans.
4. [Generate an HTTP domain](https://docs.railway.com/networking/domains/working-with-domains) for the API on port 3080. Redeploy it with the domain available. The API reads `RAILWAY_PUBLIC_DOMAIN`. For a custom domain, explicitly set `PUBLIC_URL` to the canonical HTTPS origin.
5. Check `/health`, upload a test recording and verify playback from a private browser. Verify that only the API is exposed and that bucket objects cannot be accessed publicly. Check worker logs if processing stalls.

## Turn the project into a template

This is a source-controlled scaffold. There is no live marketplace listing in this repository. After validating a deployment, use [Create Template from Project](https://docs.railway.com/templates/create). Confirm the public API domain, private worker, bucket references and PostgreSQL volume. Replace your own administrator settings with required per-installation inputs. Remove any remaining secrets, OAuth mappings or domain overrides. Test the template in a separate environment before sharing its generated URL.
