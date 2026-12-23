import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { readFile } from 'node:fs/promises';
import { test } from 'node:test';
import { fileURLToPath } from 'node:url';
import { createApi } from '../src/api.mjs';
import { answer, CATEGORIES, definitions, onInteraction, suggest } from '../src/commands.mjs';
import { nearest } from '../src/match.mjs';

const fixture = async (name) => JSON.parse(await readFile(new URL(`fixtures/${name}.json`, import.meta.url), 'utf8'));
const fixtures = {};
for (const name of ['safes', 'vehicles', 'weapons', 'cheats', 'places', 'search', 'news']) fixtures[name] = await fixture(name);

/** A fetch that answers from the fixtures and notes every address. */
function fake(calls = []) {
  return async (url) => {
    calls.push(url);
    const name = new URL(url).pathname.split('/')[2];
    return Response.json(fixtures[name]);
  };
}
const options = (values) => ({ getString: (name) => values[name], getFocused: () => values.focused });
const api = () => createApi({ fetch: fake() });
const embed = (reply) => reply.embeds[0].toJSON();

test('Discord takes the command definitions', () => {
  const names = definitions.map((d) => d.toJSON().name);
  assert.deepEqual(names, ['safe', 'car', 'weapon', 'nearest', 'cheats', 'news']);
  assert.ok(Object.keys(CATEGORIES).length <= 25);
});

test('autocomplete suggests safes and loads the list once', async () => {
  const calls = [];
  const client = createApi({ fetch: fake(calls) });
  const [first] = await suggest(client, 'safe', 'laundry');
  await suggest(client, 'safe', 'casa');
  assert.deepEqual(first, { name: 'Abandoned laundry, Belville', value: 'abandoned-laundry-belville' });
  assert.equal(calls.length, 1);
});

test('/safe shows the code', async () => {
  const card = embed(await answer(api(), 'safe', options({ name: 'abandoned-laundry-belville' })));
  assert.match(card.description, /`62412`/);
  assert.equal(card.url, 'https://grand6.dev/safes/abandoned-laundry-belville');
});

test('/safe says when there is nothing', async () => {
  assert.deepEqual(await answer(api(), 'safe', options({ name: 'zzzz' })), { content: 'Nothing found for "zzzz".' });
});

test('/car and /weapon show facts', async () => {
  const car = fixtures.vehicles.data[0];
  assert.equal(embed(await answer(api(), 'car', options({ name: car.slug }))).title, car.name);
  const weapon = fixtures.weapons.data[0];
  const facts = embed(await answer(api(), 'weapon', options({ name: weapon.slug }))).fields;
  assert.ok(facts.some((f) => f.name === 'Price' && f.value.startsWith('$')));
});

test('nearest sorts by distance and gives the direction', () => {
  const places = [{ position: { x: 0, y: 100 } }, { position: { x: -10, y: 0 } }, { position: null }];
  assert.deepEqual(nearest(places, { x: 0, y: 0 }).map((p) => [p.distance, p.direction]), [[10, 'west'], [100, 'north']]);
});

test('/nearest, /cheats and /news answer', async () => {
  assert.match(embed(await answer(api(), 'nearest', options({ what: 'gas_station', from: 'laundry' }))).description, / m (north|south|east|west)/);
  assert.ok(embed(await answer(api(), 'cheats', options({ group: fixtures.cheats.data[0].category }))).fields.length > 0);
  assert.match(embed(await answer(api(), 'news', options({}))).description, /https:\/\/grand6\.dev\/news\//);
});

test('a used up limit becomes a sentence and pings nobody', async () => {
  const client = createApi({ fetch: async () => Response.json({ error: { message: 'slow down' } }, { status: 429, headers: { 'retry-after': '600' } }) });
  const replies = [];
  await onInteraction(client, {
    commandName: 'news', options: options({}), isAutocomplete: () => false, isChatInputCommand: () => true,
    deferReply: async () => {}, editReply: async (reply) => replies.push(reply),
  }, () => {});
  assert.deepEqual(replies, [{ content: 'The free limit is used up. Try again in 10 minutes.', allowedMentions: { parse: [] } }]);
});

test('an old answer stays in use when the API fails later', async () => {
  let time = 0;
  let broken = false;
  const client = createApi({ now: () => time, fetch: async (url) => (broken ? Response.json({ error: { message: 'down' } }, { status: 500 }) : fake()(url)) });
  const before = await client.news();
  time = 10_000_000;
  broken = true;
  assert.deepEqual(await client.news(), before);
});

test('without a token the bot says what is missing', () => {
  const { DISCORD_TOKEN, ...env } = process.env;
  const result = spawnSync(process.execPath, [fileURLToPath(new URL('../src/bot.mjs', import.meta.url))], { env, encoding: 'utf8' });
  assert.equal(result.status, 1);
  assert.match(result.stderr, /DISCORD_TOKEN/);
});
