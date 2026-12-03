// Read-only public feed for the Fresh Jobs worksheet (gid=0).
// Never export the Application Tracker or other personal tabs here.
window.JOB_MANAGER_CONFIG = Object.freeze({
  sheetUrl: 'https://docs.google.com/spreadsheets/d/1oa2mGF_USys7FafmMhh-1FncQSVpSFc2OLXMUbFbPr0/edit#gid=0',
  publicJobsCsv: 'https://docs.google.com/spreadsheets/d/1oa2mGF_USys7FafmMhh-1FncQSVpSFc2OLXMUbFbPr0/export?format=csv&gid=0',
  fallbackJobsCsv: './data/jobs.csv',
  githubUrl: 'https://github.com/TF0X/job-manager'
});