let baseUrl = String(import.meta.env.VITE_API_BASE_URL || '').trim().replace(/\/$/, '')
// #ifdef H5
if (!baseUrl && import.meta.env.DEV) baseUrl = '/api'
// #endif
export { baseUrl }
