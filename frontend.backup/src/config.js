// Environment-driven API base URL.
//   1. REACT_APP_API_URL from .env / build environment (takes precedence).
//   2. Fallback: localhost (safe local-development default).
//
// Production deployments MUST set REACT_APP_API_URL via their hosting
// platform (Vercel, etc.). Never hardcode a production URL here.
const getApiUrl = () => {
  const envUrl = process.env.REACT_APP_API_URL;
  if (envUrl) return envUrl.replace(/\/$/, '');

  return 'http://localhost:5000/api/v1';
};

const BASE_URL = getApiUrl();
export default BASE_URL;
export const API_URL = BASE_URL;
export const API = BASE_URL;
