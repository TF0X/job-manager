# Job Manager ✳

A personal job-hunting dashboard that runs entirely as a static site. Built with vanilla HTML, CSS, and JavaScript, and designed for GitHub Pages. No server, database, token, login, API key, build pipeline, or backend required.

## What it shows

- **Overview:** open job leads, tracked recruitment cases, interview indicators, offers, actionable follow-ups, estimated fit scores and a multicloud market chart.
- **Job explorer:** search AWS, Azure, cloud infrastructure, DevOps, SRE, Terraform and Kubernetes roles; filter remote/healthcare, sort by match and open original links.
- **Applications:** import your own application history from Google Sheets, search/filter status, manually add phone-screen and recruitment cases, edit/delete local cases, and export updated CSV.
- **Startup radar:** company, funding, role, hiring evidence and links from the Startup Radar sheet.
- **Referral radar:** leads, people, contacted status and related roles from the Referral Radar sheet.
- **Activity & logs:** run outcomes, new record counts and history from Run Logs.

## Privacy: very important

**This GitHub repository is PUBLIC. Never commit your private Application Tracker, Gmail messages, phone logs, or personal exports.** Only `data/jobs.csv` is committed and publicly accessible. The site has no authentication, so anyone could read any file you upload to the repo.

Personal files are imported through the browser's file picker and parsed entirely on your own device. They are not sent to GitHub or a service. This site does not make requests to your private Google Sheet. The **Remember on this device** checkbox is optional: when selected, private data is saved **unencrypted** to this browser's `localStorage`; otherwise it is kept within the current browser session using `sessionStorage`. Do not enable saving on shared devices. You can delete your data through browser site-data controls.

**Important:** Local changes do not update Google Sheets. Export updated applications to CSV if you want a portable backup. Browser storage can be lost by clearing site data or switching devices.

## Import personal data from Google Sheets

1. Open the private **Job Hunting Database** Google Sheet.
2. Switch to **Application Tracker** (or **Startup Radar**, **Referral Radar**, **Run Logs**).
3. Use **File → Download → Comma-separated values (.csv)**. This exports just the current tab.
4. On your site click **Import CSV** and choose the matching destination.
5. Repeat for other tabs; data is maintained in your browser only.

Imports match columns by header name, merge application records by Application ID and jobs by apply URL, and support manually entered recruiter phone calls. Importing Startup / Referral / Run Logs replaces each of those local datasets.

The Application Tracker expects at least `Company`, `Role`, and `Status` columns, matching the existing Google Sheet.

## Public listing feed

`data/jobs.csv` is a sanitized, read-only public snapshot of the Fresh Jobs tab. The default config uses the relative URL `./data/jobs.csv` so it works under `https://tf0x.github.io/job-manager/`.

To update the public listings, export **Fresh Jobs** CSV, review and remove any private fields, then replace `data/jobs.csv` in the repo and commit. The user-facing dashboard will reload it on the next page load. The default 16 job leads were discovered on 3 Dec 2026; live employer vacancies and post dates are **not guaranteed**.

## Development

```bash
python3 -m http.server 8000
# open http://localhost:8000
```

## GitHub Pages deployment

The workflow at `.github/workflows/pages.yml` uploads the static repository. In GitHub **Settings → Pages → Build and deployment → Source**, choose **GitHub Actions**. If GitHub Pages has not been enabled, the `actions/configure-pages` step may fail until you set the source. The target site URL is `https://tf0x.github.io/job-manager/` after a successful deployment.

## Source of truth

The private Google Sheet is still the source of truth for your application tracking. This site deliberately does **not** claim automatic sync to private Apps/Sheets or modify your Google Sheet. Real-time private sync would need authentication and a secure backend or a local-only Google OAuth integration, not a public CSV URL.

License: MIT.

## Google Sheets job feed

The static site reads `Fresh Jobs` directly from the workbook's read-only CSV export endpoint:

`https://docs.google.com/spreadsheets/d/1oa2mGF_USys7FafmMhh-1FncQSVpSFc2OLXMUbFbPr0/export?format=csv&gid=0`

If that endpoint cannot be fetched anonymously (privacy settings, cross-origin restrictions, or an unpublished sheet), the site uses the included `data/jobs.csv` snapshot. The UI displays the source in its header. The Google Sheets URL is hardcoded in `config.js`.

**Security:** This Google Sheets file also contains personal `Application Tracker` data. Do not make the whole workbook public to make the Fresh Jobs feed work; sharing an entire spreadsheet publicly may expose its other tabs. For a truly public live feed, copy only sanitized jobs into a separate public spreadsheet or publish just the safe data to a standalone CSV. Applications are local-only CSV imports.