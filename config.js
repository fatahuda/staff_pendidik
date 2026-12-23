// Konfigurasi endpoint Web App Google Apps Script
window.APP_CONFIG = {
  // Ganti URL di bawah ini dengan URL Web App hasil Deploy di Google Apps Script
  API_URL: localStorage.getItem('SP_API_URL') || 'https://script.google.com/macros/s/REPLACE_WITH_DEPLOYMENT_ID/exec',
  APP_NAME: 'Staff Pendidik',
  VERSION: 'Fase 1 (v1.3 - Sheets)'
};
