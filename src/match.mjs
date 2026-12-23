const plain = (text) => String(text).normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();

/** Entries whose name has every word, the ones that start with the text first. */
export function match(entries, words) {
  const text = plain(words).trim();
  const parts = text.split(/\s+/).filter(Boolean);
  return entries
    .filter((entry) => parts.every((part) => plain(entry.name).includes(part)))
    .sort((a, b) => Number(!plain(a.name).startsWith(text)) - Number(!plain(b.name).startsWith(text)) || a.name.localeCompare(b.name));
}

/** The entry that was picked from the list (its slug), or the best match for typed words. */
export function pick(entries, value) {
  return entries.find((entry) => entry.slug === value) ?? match(entries, value)[0] ?? null;
}

/** What Discord shows under the field: at most 25, names at most 100 characters. */
export function choices(entries, words) {
  return match(entries, words).slice(0, 25).map((entry) => ({ name: entry.name.slice(0, 100), value: entry.slug.slice(0, 100) }));
}

const DIRECTIONS = ['east', 'north east', 'north', 'north west', 'west', 'south west', 'south', 'south east'];

/** Distance in game metres and direction. x grows to the east, y to the north. */
export function nearest(places, from, count = 3) {
  return places
    .filter((place) => place.position)
    .map((place) => {
      const dx = place.position.x - from.x;
      const dy = place.position.y - from.y;
      const turn = Math.round(Math.atan2(dy, dx) / (Math.PI / 4));
      return { ...place, distance: Math.hypot(dx, dy), direction: DIRECTIONS[(turn + 8) % 8] };
    })
    .sort((a, b) => a.distance - b.distance)
    .slice(0, count);
}
