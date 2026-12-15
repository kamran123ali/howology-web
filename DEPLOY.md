# Deploying Howology Web

The web app is a static site: `npm run build` turns it into plain HTML, CSS and
JavaScript in `dist/`. It needs no Node server in production. The browser calls
the Howology API (the Railway backend) directly.

```
 browser ──► your server (this app, static files)
    │
    └──────► https://<api>.up.railway.app/v1  (the backend, unchanged)
```

## 1. Choose the address

Decide the public address first, for example `https://app.howology.com`. Three
settings depend on it (steps 2 and 3).

## 2. Allow that address on the backend (Railway)

In Railway → the backend service → **Variables**:

| Variable | Value | Why |
|---|---|---|
| `CORS_ORIGINS` | `https://app.howology.com` | Without it the browser blocks every API call from your site. Exact origin: scheme + host, no path, no trailing slash. Comma-separate several. |

Railway redeploys when a variable changes. Check it took effect (expect an
`access-control-allow-origin` line naming your address):

```bash
curl -si -X OPTIONS https://sciencelearningbackend-production-da08.up.railway.app/v1/config \
  -H 'Origin: https://app.howology.com' -H 'Access-Control-Request-Method: GET' | grep -i allow-origin
```

## 3. Build settings

These are read when the app is **built** and baked into the files. Changing one
means building again.

| Variable | Required | Value |
|---|---|---|
| `VITE_API_BASE` | yes | `https://sciencelearningbackend-production-da08.up.railway.app` (no `/v1`, no trailing slash) |
| `VITE_GOOGLE_CLIENT_ID` | no | A Google OAuth **web** client id. Add your site under *Authorized JavaScript origins* in Google Cloud, and add the same id to the backend's `GOOGLE_CLIENT_IDS`. Leave empty to hide the Google button. |

## 4. Deploy — pick one way

### A. Docker (any VPS or container host)

```bash
docker build -t sciencelearningweb \
  --build-arg VITE_API_BASE=https://sciencelearningbackend-production-da08.up.railway.app .
docker run -d --name sciencelearningweb --restart unless-stopped -p 8080:80 sciencelearningweb
```

The image is nginx serving `dist/` with `deploy/nginx.conf`. Put HTTPS in front
of port 8080 (step 5).

### B. Plain nginx on a server

```bash
npm ci
VITE_API_BASE=https://sciencelearningbackend-production-da08.up.railway.app npm run build
rsync -a --delete dist/ user@server:/var/www/sciencelearningweb/
```

On the server, use `deploy/nginx.conf` as the site config, changing `root` to
`/var/www/sciencelearningweb` and `server_name` to your domain. Then
`sudo nginx -t && sudo systemctl reload nginx`.

### C. A static host (Netlify, Vercel, Cloudflare Pages, Render)

| Setting | Value |
|---|---|
| Build command | `npm run build` |
| Output directory | `dist` |
| Node version | 22 |
| Environment variables | as in step 3 |

Add a rewrite of every path to `/index.html` (a "single-page app" rewrite):

- Netlify: a file `public/_redirects` containing `/*  /index.html  200`
- Vercel: `vercel.json` with `{ "rewrites": [{ "source": "/(.*)", "destination": "/" }] }`
- Cloudflare Pages: nothing to do, it does this already

## 5. HTTPS

Required: sign-in, the service worker and "install app" only work over HTTPS.

- Behind Caddy, it is automatic:
  ```
  app.howology.com {
    reverse_proxy localhost:8080
  }
  ```
- With nginx on the host: `sudo certbot --nginx -d app.howology.com`.
- Static hosts provide it.

## 6. Check the deploy

1. Open `https://app.howology.com` in a private window. The landing page loads.
2. Open the browser's developer tools → Network. Press **Get started free**.
   Calls to `.../v1/session/anonymous` and `.../v1/me/state` succeed (no
   CORS errors in the console).
3. Reload on a deep link such as `https://app.howology.com/settings`. It loads
   instead of showing a 404.
4. Ask a question under **Ask anything**; progress lines stream in.
5. Sign in and confirm your progress matches the phone app.

## Updating

Build and deploy again the same way. The service worker picks up the new
version on the next visit; `index.html` and `sw.js` are served with
`Cache-Control: no-cache` so nobody gets stuck on an old copy.

## Things to know

- **Don't proxy `/v1` through your web server.** It works, but every visitor
  then reaches the API from your server's IP, and the API rate-limits by IP
  (for example 20 new guest sessions per 5 minutes). Call the API directly,
  as above.
- **Test subscriptions** need `BILLING_WEB_MOCK=true` on the backend, as now.
  Remove it before real customers use the site, unless
  `BILLING_WEB_MOCK_EMAILS` limits it.
- **Password reset and email confirmation links** point at the backend's own
  pages (`PUBLIC_BASE_URL`), not at this site. Nothing to change.
- **Try a production build locally** before deploying: `npm run build && npm run preview`
  serves it at http://localhost:4173, proxied to the API.

## Troubleshooting

| Symptom | Cause |
|---|---|
| Console: "blocked by CORS policy" | Your exact origin isn't in `CORS_ORIGINS`, or Railway hasn't redeployed yet |
| Requests go to your own domain's `/v1/...` and 404 | `VITE_API_BASE` was empty at build time; rebuild with it set |
| Deep links show 404 | The single-page rewrite (step 4) is missing |
| Old version after deploying | `index.html` or `sw.js` is cached; serve them with `Cache-Control: no-cache` |
| Google button missing | `VITE_GOOGLE_CLIENT_ID` was empty at build time |
