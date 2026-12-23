window.SP_API = {
  getBaseUrl() {
    const fromStorage = localStorage.getItem('SP_API_URL') || '';
    const fromConfig = (window.APP_CONFIG && window.APP_CONFIG.API_URL) ? window.APP_CONFIG.API_URL : '';
    return (fromStorage || fromConfig).trim();
  },
  getToken() {
    return sessionStorage.getItem('SP_SESSION_TOKEN') || '';
  },
  setToken(token) {
    if (token) sessionStorage.setItem('SP_SESSION_TOKEN', token);
    else sessionStorage.removeItem('SP_SESSION_TOKEN');
  },
  async call(action, payload = {}) {
    const baseUrl = this.getBaseUrl();
    if (!baseUrl || baseUrl.includes('REPLACE_WITH_DEPLOYMENT_ID')) {
      throw new Error('URL Web App Google Apps Script belum diatur. Buka Pengaturan Endpoint di halaman login.');
    }
    const body = JSON.stringify({
      action,
      token: this.getToken(),
      payload
    });

    // Menggunakan text/plain agar terhindar dari CORS preflight issue pada Apps Script Web App
    const res = await fetch(baseUrl, {
      method: 'POST',
      headers: { 'Content-Type': 'text/plain;charset=utf-8' },
      body
    });

    const text = await res.text();
    let json;
    try {
      json = JSON.parse(text);
    } catch (e) {
      throw new Error('Respons server tidak valid: ' + text.slice(0, 180));
    }
    if (!json.ok) {
      const err = new Error(json.error || 'Terjadi kesalahan pada server.');
      err.code = json.code || 'API_ERROR';
      throw err;
    }
    return json.data;
  }
};
