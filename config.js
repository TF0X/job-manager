// Read-only endpoints; these do not grant access to a private spreadsheet.
// Do not publish this repository's data if you want application history kept private.
window.JOB_MANAGER_CONFIG = Object.freeze({
  googleClientId: '', // OAuth 2.0 Web client ID; see README setup instructions.
  sheetTabs: Object.freeze({ jobs: 'Fresh Jobs', applications: 'Application Tracker', startups: 'Startup Radar', referrals: 'Referral Radar', activity: 'Run Logs' }),
  sheetUrl: 'https://docs.google.com/spreadsheets/d/1oa2mGF_USys7FafmMhh-1FncQSVpSFc2OLXMUbFbPr0/edit',
  sources: Object.freeze({
    jobs: 'https://docs.google.com/spreadsheets/d/1oa2mGF_USys7FafmMhh-1FncQSVpSFc2OLXMUbFbPr0/export?format=csv&gid=0',
    startups: 'https://docs.google.com/spreadsheets/d/1oa2mGF_USys7FafmMhh-1FncQSVpSFc2OLXMUbFbPr0/export?format=csv&gid=101',
    referrals: 'https://docs.google.com/spreadsheets/d/1oa2mGF_USys7FafmMhh-1FncQSVpSFc2OLXMUbFbPr0/export?format=csv&gid=102',
    applications: 'https://docs.google.com/spreadsheets/d/1oa2mGF_USys7FafmMhh-1FncQSVpSFc2OLXMUbFbPr0/export?format=csv&gid=103',
    activity: 'https://docs.google.com/spreadsheets/d/1oa2mGF_USys7FafmMhh-1FncQSVpSFc2OLXMUbFbPr0/export?format=csv&gid=105'
  }),
  fallbackJobsCsv: './data/jobs.csv',
  githubUrl: 'https://github.com/TF0X/job-manager'
});