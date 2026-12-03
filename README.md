# Cloud Role Radar

A fast, simple, **static and read-only public dashboard** for DevOps, Cloud, SRE, and Platform Engineering opportunities. No account, database, backend, build framework, npm packages, secrets, cookies, or login required.

## Features

- Responsive role cards, full-text search, keyboard shortcut `/`, sorting by score or company.
- Quick filters for **AWS**, **Azure**, **Remote**, **Healthcare & biotech**.
- Live metrics calculated from the CSV (nothing hardcoded in the stats).
- Direct link to the employer/ATS listing, CSV download and transparent source caveats.
- Client-side RFC-4180 CSV parser. Data values are rendered as **text nodes** to prevent HTML injection.
- Works on GitHub Pages or any standard static web host.
- Public feed excludes all private Gmail, salary, recruiter, applicant, phone, interview and application status data.

## Local preview

```bash
python3 -m http.server 8080
# Open http://localhost:8080
```

Opening `index.html` directly as a `file://` URL will not load CSV in some browsers due to browser security policies. Use a local HTTP server.

## Publish as a new GitHub repository

1. Create a **public** repository on GitHub, e.g. `cloud-role-radar`. Don't add a separate README or `.gitignore` to the empty remote.
2. From this directory run:

```bash
git remote add origin https://github.com/YOUR-USERNAME/cloud-role-radar.git
git push -u origin main
```

3. Go to GitHub repository **Settings → Pages → Build and deployment → Source: GitHub Actions**. The included workflow deploys the site on each push.
4. Your public URL will be `https://YOUR-USERNAME.github.io/cloud-role-radar/` after the workflow completes.
5. Update `githubUrl` in `config.js` with the repository URL and commit it.

> This bundle is an initialized local Git repository. If you downloaded it as a zip, the repository history may not be retained in some unzip workflows; in that case run `git init -b main && git add . && git commit -m "Initial static job dashboard"` before adding `origin`.

## Public read-only CSV (important)

**Default:** `data/jobs.csv` is committed as part of the public repo. The website reads it using `fetch('./data/jobs.csv')`. Visitors can download/read the file, but **cannot change it** without GitHub repository write permissions. This is the lowest-risk and cheapest setup.

### Update the CSV

Replace `data/jobs.csv` with an updated, **sanitized public export** and commit the change. GitHub Actions redeploys the site automatically. Do not publish your source Google Sheet directly: it also contains a private Application Tracker, recruiter correspondence, and other sensitive fields.

Required CSV columns (exact spelling):

```csv
company,role,experience,skills,industry,location,work_mode,healthcare,score,apply_url,discovered_at,verification
```

Optional public Google Sheets feed:

1. Create a **new separate spreadsheet** with **only** those 12 public columns. Never share the original seven-tab private tracker.
2. Publish **only that sanitized public sheet** to the web as **CSV**, and copy its public CSV URL. Publication makes its contents available to anyone with the link; readers still cannot edit.
3. Replace `csvUrl` in `config.js` with that public CSV URL. Keep `fallbackCsvUrl` as `./data/jobs.csv`.
4. Google Sheets endpoints may reject cross-origin browser requests depending on the endpoint and published permissions. If the browser can't fetch the URL, the site uses the committed CSV snapshot instead. For a production-grade auto-sync, run a GitHub Action to download the public CSV and commit a sanitized snapshot; do **not** put Google credentials in browser JS.

## Data sourcing

The initial 16 records were taken from the **Fresh Jobs** tab of the private Job Hunting Database on Dec 3, 2026. Source links in the initial dataset point to company-hosted ATS job URLs. **Discovery date is not a job posting date.** The source was indexed, but every listing's current open status was not independently rechecked. A score is an editorial fit heuristic, not a hiring probability.

This is a **public jobs directory**, not a public personal application dashboard. Application outcomes and recruiter messages remain private.

## Deployment checklist

- [ ] Public GitHub repository created and pushed.
- [ ] Pages source changed to GitHub Actions.
- [ ] Repository URL set in `config.js`.
- [ ] Site URL verified in mobile and desktop browsers.
- [ ] Confirm only sanitized records appear in `data/jobs.csv`.
- [ ] Refresh records regularly; expired job links can persist until next verification.

## License

MIT, see `LICENSE`.