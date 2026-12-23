// Reads the Grand6 API and keeps the answers for a while. Autocomplete runs on every key press,
// so lists are loaded once and filtered here. That keeps the bot inside the free limit.
const HOUR = 3_600_000;

export class ApiError extends Error {
  constructor(status, message, retryAfter) {
    super(message);
    this.status = status;
    this.retryAfter = retryAfter;
  }
}

export function createApi({ key, fetch: send = fetch, now = Date.now, baseUrl = 'https://api.grand6.dev' } = {}) {
  const cache = new Map();

  async function request(path) {
    const response = await send(`${baseUrl}${path}`, {
      headers: { accept: 'application/json', ...(key ? { 'x-api-key': key } : {}) },
      signal: AbortSignal.timeout(10_000),
    });
    const body = await response.json().catch(() => null);
    if (!response.ok) throw new ApiError(response.status, body?.error?.message ?? `Status ${response.status}`, Number(response.headers.get('retry-after')) || null);
    return body;
  }

  /** Keeps a promise, so that ten people who ask at once cause one request. An old answer stays in use when a new one fails. */
  function cached(name, ttl, load) {
    const hit = cache.get(name);
    if (hit && now() < hit.until) return hit.value;
    const value = load().catch((error) => {
      if (hit) {
        cache.set(name, { value: hit.value, until: now() + 60_000 });
        return hit.value;
      }
      cache.delete(name);
      throw error;
    });
    cache.set(name, { value, until: now() + ttl });
    if (cache.size > 200) cache.delete(cache.keys().next().value);
    return value;
  }

  async function pages(path) {
    const all = [];
    let cursor = null;
    do {
      const join = path.includes('?') ? '&' : '?';
      const page = await request(`${path}${join}limit=100${cursor ? `&cursor=${encodeURIComponent(cursor)}` : ''}`);
      all.push(...page.data);
      cursor = page.meta.next_cursor;
    } while (cursor);
    return all;
  }

  return {
    safes: () => cached('safes', HOUR, () => pages('/v1/safes')),
    vehicles: () => cached('vehicles', 6 * HOUR, () => pages('/v1/vehicles')),
    weapons: () => cached('weapons', 6 * HOUR, () => pages('/v1/weapons')),
    cheats: () => cached('cheats', HOUR, () => pages('/v1/cheats')),
    places: (category) => cached(`places ${category}`, 6 * HOUR, () => pages(`/v1/places?category=${encodeURIComponent(category)}`)),
    search: (words) => cached(`search ${words.toLowerCase()}`, HOUR, async () => (await request(`/v1/search?${new URLSearchParams({ q: words, kind: 'place', limit: '10' })}`)).data),
    news: () => cached('news', 15 * 60_000, async () => (await request('/v1/news?limit=4')).data),
  };
}
