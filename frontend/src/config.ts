const configuredUrl = import.meta.env.VITE_BACKEND_URL?.trim();
const fallbackUrl = import.meta.env.DEV ? 'http://localhost:3000' : undefined;
const apiUrl = configuredUrl || fallbackUrl;

if (!apiUrl) {
  throw new Error('Set VITE_BACKEND_URL to the Express origin');
}

const url = new URL(apiUrl);
if (!['http:', 'https:'].includes(url.protocol) || url.pathname !== '/' ||
    url.search || url.hash || url.username || url.password) {
  throw new Error('VITE_BACKEND_URL must be an HTTP(S) origin');
}

export const backendUrl = url.origin;
