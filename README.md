# neilo.me

The friendly arcade where kids play, create & share games. Built by Neil.

This is a **static site** — no build step, no dependencies. Just upload all the files.

## Files (keep ALL of them, at the repo root)
- `index.html` — the website
- `NeiloMascot.dc.html` — the neilo mascot component (loaded by index.html)
- `neilo-arcade.js` — the games engine + audio
- `support.js` — the runtime
- `vercel.json` — static hosting config (clean URLs + basic security headers)

> Upload all five files together at the root. They must stay side-by-side so the
> mascot and games load correctly.

## Deploy to Vercel via GitHub

### 1. Put this folder in a GitHub repo
- Go to https://github.com/new and create a repo named `neilo` (Public or Private).
- Upload all the files in this folder so they sit at the
  **root** of the repo (not inside a subfolder).
  - Easiest: on the new repo page click **"uploading an existing file"** and drag them in.
  - Or with git:
    ```bash
    git init
    git add .
    git commit -m "neilo.me launch"
    git branch -M main
    git remote add origin https://github.com/<your-username>/neilo.git
    git push -u origin main
    ```

### 2. Import the repo into Vercel
- Go to https://vercel.com → sign in with GitHub → **Add New… → Project**.
- Select the `neilo` repo → **Import**.
- Framework Preset: **Other** (it's static). Leave Build & Output settings empty.
- Click **Deploy**. In ~30s it's live on a `*.vercel.app` URL.

### 3. Connect your GoDaddy domain `neilo.me`
- In the Vercel project: **Settings → Domains → Add** → type `neilo.me` → Add.
- Vercel shows the DNS records to set. In **GoDaddy → your domain → DNS**:
  - Add an **A** record: Host `@` → Value `76.76.21.21` (Vercel's IP — use whatever Vercel shows).
  - Add a **CNAME** record: Host `www` → Value `cname.vercel-dns.com`.
  - Remove any conflicting "Parked"/Forwarding records GoDaddy added by default.
- Back in Vercel, also add `www.neilo.me` and set it to redirect to `neilo.me` (or vice-versa).
- Wait ~10–60 min for DNS to propagate. Vercel issues the HTTPS certificate automatically.

Every future change: edit `index.html`, push to GitHub, and Vercel redeploys on its own.

## Notes for later (back-end work)
The current logins (admin/team) and parent settings are stored in each visitor's own
browser — perfect for launch/demo, but real accounts, kid game uploads, moderation, and
ad-revenue payouts will need a back-end + database. That's a separate build when you're ready.
