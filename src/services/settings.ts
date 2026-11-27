export interface BackendSettings {
  backendUrl: string;
  apiKey: string;
}

const BACKEND_SETTINGS_KEY = 'motherguard_backend_settings_v1';

export function getEnvDefaultBackendUrl(): string {
  const raw =
    typeof import.meta !== 'undefined' && import.meta.env
      ? String(import.meta.env.VITE_API_URL || '')
      : '';
  const cleaned = raw.trim().replace(/\/+$/, '');
  if (cleaned) return cleaned;
  if (typeof window !== 'undefined' && window.location?.origin) {
    return window.location.origin.replace(/\/+$/, '');
  }
  return '/';
}

export function getBackendSettings(): BackendSettings {
  const defaultUrl = getEnvDefaultBackendUrl();
  try {
    const raw = localStorage.getItem(BACKEND_SETTINGS_KEY);
    if (!raw) {
      return { backendUrl: defaultUrl, apiKey: '' };
    }
    const parsed = JSON.parse(raw) as Partial<BackendSettings>;
    const savedUrl =
      typeof parsed.backendUrl === 'string' ? parsed.backendUrl.trim().replace(/\/+$/, '') : '';
    return {
      backendUrl: savedUrl || defaultUrl,
      apiKey: typeof parsed.apiKey === 'string' ? parsed.apiKey.trim() : '',
    };
  } catch {
    return { backendUrl: defaultUrl, apiKey: '' };
  }
}

export function saveBackendSettings(input: BackendSettings): BackendSettings {
  const trimmedUrl = input.backendUrl.trim().replace(/\/+$/, '');
  const normalized: BackendSettings = {
    backendUrl: trimmedUrl || getEnvDefaultBackendUrl(),
    apiKey: input.apiKey.trim(),
  };
  localStorage.setItem(BACKEND_SETTINGS_KEY, JSON.stringify(normalized));
  window.dispatchEvent(new CustomEvent('motherguard:settings-changed', { detail: normalized }));
  return normalized;
}

export function resolveBackendEndpoint(
  baseUrlInput: string,
  path: string
): { ok: true; url: string } | { ok: false; error: string } {
  const cleanPath = path.startsWith('/') ? path : `/${path}`;
  const trimmed = (baseUrlInput.trim().replace(/\/+$/, '') || getEnvDefaultBackendUrl()).trim();

  // Allow explicit '/' or empty fallback for same-origin app server
  if (!trimmed || trimmed === '/') {
    return { ok: true, url: cleanPath };
  }

  try {
    const parsed = new URL(trimmed);
    if (parsed.protocol !== 'http:' && parsed.protocol !== 'https:') {
      return {
        ok: false,
        error: 'Backend URL must start with http:// or https://.',
      };
    }
    let basePath = parsed.pathname === '/' ? '' : parsed.pathname.replace(/\/+$/, '');
    // Guard against users pasting https://host/api or https://host/api/... as Backend URL
    basePath = basePath.replace(/\/api(?:\/.*)?$/i, '');
    return {
      ok: true,
      url: `${parsed.origin}${basePath}${cleanPath}`,
    };
  } catch {
    return {
      ok: false,
      error: 'Invalid Backend URL format. Use a valid http:// or https:// URL.',
    };
  }
}
