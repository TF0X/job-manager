// Public CSV only. Never point this at the private multi-tab application tracker.
// To use a published *sanitized* Google Sheet CSV, replace the value with its public CSV export URL.
// Keep the local snapshot in data/jobs.csv as a resilient fallback.
window.CLOUD_RADAR_CONFIG = Object.freeze({
  csvUrl: './data/jobs.csv',
  fallbackCsvUrl: './data/jobs.csv',
  githubUrl: '' // Set to your new public repository URL after publishing.
});