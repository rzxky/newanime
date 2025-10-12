// Simple in-memory cache inspired by Api-Cache
// Not persisted across restarts. Suitable for dev and small deployments.

type CacheEntry = {
  ts: number;
  ttl: number;
  data: any;
};

const CACHE = new Map<string, CacheEntry>();

export async function fetchWithCache(
  url: string,
  opts?: { ttl?: number; force?: boolean; headers?: Record<string, string> },
) {
  const ttl = opts?.ttl ?? 1000 * 60 * 5; // default 5 minutes
  const force = opts?.force ?? false;
  const key = url;
  const now = Date.now();

  if (!force && CACHE.has(key)) {
    const e = CACHE.get(key)!;
    if (now - e.ts < e.ttl) {
      return e.data;
    }
  }

  try {
    const r = await fetch(url, { headers: opts?.headers });
    if (!r.ok) throw new Error(String(r.status));
    const j = await r.json();
    CACHE.set(key, { ts: now, ttl, data: j });
    return j;
  } catch (e) {
    // on error, if we have stale cache return it
    const cached = CACHE.get(key);
    if (cached) return cached.data;
    return null;
  }
}
