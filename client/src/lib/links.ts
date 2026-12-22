export const API_URL = (
  import.meta.env.VITE_API_URL || 'http://localhost:8000'
).replace(/\/$/, '');

export type SavedLink = {
  slug: string;
  destinationUrl: string;
  expiresAt: string | null;
  managementToken: string;
};

export type Stats = {
  slug: string;
  total: number;
  daily: { day: string; clicks: number }[];
};

const STORAGE_KEY = 'url-shortener-links-v2';

export function shortUrl(slug: string) {
  return `${API_URL}/r/${encodeURIComponent(slug)}`;
}

export async function request<T>(path: string, options?: RequestInit): Promise<T> {
  const response = await fetch(`${API_URL}${path}`, options);
  const data = await response.json().catch(() => null);
  if (!response.ok) {
    throw new Error(data?.error || 'Request failed. Please try again.');
  }
  return data as T;
}

export function readSaved(): SavedLink[] {
  try {
    const data = JSON.parse(localStorage.getItem(STORAGE_KEY) ?? '[]');
    if (!Array.isArray(data)) return [];
    return data.filter(item => item &&
      typeof item.slug === 'string' &&
      typeof item.destinationUrl === 'string' &&
      typeof item.managementToken === 'string' &&
      (item.expiresAt === null || typeof item.expiresAt === 'string')
    );
  } catch {
    return [];
  }
}

export function saveLinks(links: SavedLink[]) {
  localStorage.setItem(STORAGE_KEY, JSON.stringify(links));
}