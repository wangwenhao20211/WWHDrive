# WWHDrive

**WWHDrive is a public download library, not a personal cloud drive.** Visitors can browse, preview and download publicly listed files without accounts. Only the site operator edits the source configuration.

WWHDrive is a configuration-driven static file browser built with Vue 3, TypeScript and Vite. It is an independent implementation, not a modification of the old FList repository.

## Features

- Google Drive-inspired responsive UI with list/grid views, search, sorting and type filters.
- Sources: GitHub Releases, GitHub repository trees, Gitee Releases, Hugging Face Datasets and manually supplied HTTPS URLs.
- Build-time metadata indexing. The deployed browser loads one static JSON index and does not call provider APIs.
- Previews for images, video, audio, PDF, text and source files.
- Browser-local stars, recent items and theme. These actions do not modify or delete upstream files.
- Optional Cloudflare Pages download proxy generated from explicitly registered URLs. Supports GET, HEAD, Range and conditional request headers. It is not an open proxy.

## Quick start

```sh
npm install
npm run dev
```

## Configure sources

Edit `wwhdrive.config.json`. The build script reads it and creates `public/data/index.json`.

### GitHub Releases

```json
{
  "id": "app-release",
  "name": "App releases",
  "type": "github-release",
  "repo": "owner/repository",
  "includePrereleases": false,
  "proxy": true
}
```

### GitHub repository files

```json
{
  "id": "docs",
  "name": "Documentation",
  "type": "github-repo",
  "repo": "owner/repository",
  "branch": "main",
  "path": "public",
  "proxy": false
}
```

### Gitee Releases

```json
{
  "id": "gitee-release",
  "name": "Gitee downloads",
  "type": "gitee-release",
  "repo": "owner/repository",
  "proxy": true
}
```

### Hugging Face dataset

```json
{
  "id": "dataset",
  "name": "Dataset",
  "type": "huggingface-dataset",
  "repo": "namespace/dataset",
  "revision": "main",
  "path": "",
  "proxy": false
}
```

### Direct URLs

```json
{
  "id": "manual-files",
  "name": "Manual files",
  "type": "url",
  "proxy": false,
  "files": [
    {
      "name": "manual.pdf",
      "path": "documents/manual.pdf",
      "url": "https://example.com/manual.pdf",
      "size": 123456,
      "mime": "application/pdf",
      "modified": "2026-12-31T00:00:00Z"
    }
  ]
}
```

The full configuration is an array:

```json
{
  "$schema": "./schemas/config.schema.json",
  "site": {
    "title": "WWHDrive",
    "description": "My files",
    "owner": "Me"
  },
  "proxy": {
    "enabled": true,
    "routePrefix": "/down"
  },
  "sources": [
    {
      "id": "app-release",
      "name": "App releases",
      "type": "github-release",
      "repo": "owner/repository",
      "proxy": true
    }
  ]
}
```

Source IDs must be unique and use lowercase letters, digits and hyphens. Paths are relative to a source. For repository and dataset sources, `path` can limit indexing to a subdirectory.

## API tokens (optional)

Set tokens as GitHub Actions secrets or local environment variables. They are never embedded in the client bundle.

- `GITHUB_TOKEN`: raises GitHub API rate limits and permits private repositories if the token has read access.
- `GITEE_TOKEN`: Gitee API token.
- `HF_TOKEN`: Hugging Face token for gated/private datasets.

For GitHub Actions, add the secrets in repository Settings → Secrets and variables → Actions. Then map them to the build step environment.

## Build

```sh
npm run build
npm run preview
```

Build steps:
1. Fetch source metadata and generate `public/data/index.json`.
2. Type-check and build the Vue app into `dist/`.
3. If proxying is enabled and at least one file opted in, generate Cloudflare Pages `dist/_worker.js` and `dist/_routes.json`, and write each file's proxy URL into the static index.

For GitHub Pages, deploy the `dist/` directory. The Vite base path is relative, so the app can run at `https://owner.github.io/WWHDrive/`. Cloudflare Pages can also deploy the same `dist/` directory. The generated Pages Worker is only used by Cloudflare Pages; GitHub Pages ignores it and uses original source URLs.

## Download proxy notes

Only URLs listed in the generated build-time mapping can be proxied. The worker does not accept a destination URL from the request. A random path prefix is generated on each build. Range and HEAD requests are forwarded to the upstream host. Upstream availability, CORS policy and provider rate limits still apply.

## Browser-local behavior

Stars, recent history and theme are stored in localStorage. They only affect the current visitor's browser and never modify upstream files.

## License

Apache License 2.0. See [LICENSE](./LICENSE).
