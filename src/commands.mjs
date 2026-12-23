import { EmbedBuilder, SlashCommandBuilder } from 'discord.js';
import { choices, nearest, pick } from './match.mjs';

const PINK = 0xef7bab;
const SITE = 'https://grand6.dev';

/** Category of the API and the label in Discord. At most 25. */
export const CATEGORIES = {
  gas_station: 'Gas station',
  gun_store: 'Gun shop',
  clothing_store: 'Clothes shop',
  barber: 'Barber',
  tattoo_parlor: 'Tattoo parlour',
  convenience_store: 'Convenience store',
  pawn_shop: 'Pawn shop',
  jewelry_store: 'Jewellery store',
  bar: 'Bar',
  nightclub: 'Nightclub',
  hotel: 'Hotel',
};

const CHEAT_GROUPS = { money: 'Money', vehicle: 'Vehicles', weapons: 'Weapons', player: 'Player', world: 'World', filter: 'Filters' };
const asChoices = (map) => Object.entries(map).map(([value, name]) => ({ name, value }));
const named = (name, description) => (option) => option.setName(name).setDescription(description).setRequired(true).setMaxLength(100).setAutocomplete(true);

export const definitions = [
  new SlashCommandBuilder().setName('safe').setDescription('A GTA 6 safe or door code').addStringOption(named('name', 'Start typing the name of the safe')),
  new SlashCommandBuilder().setName('car').setDescription('A vehicle in GTA 6').addStringOption(named('name', 'Start typing the name of the vehicle')),
  new SlashCommandBuilder().setName('weapon').setDescription('A weapon in GTA 6').addStringOption(named('name', 'Start typing the name of the weapon')),
  new SlashCommandBuilder()
    .setName('nearest')
    .setDescription('The nearest shop, station or bar to a place')
    .addStringOption((o) => o.setName('what').setDescription('What you need').setRequired(true).addChoices(...asChoices(CATEGORIES)))
    .addStringOption((o) => o.setName('from').setDescription('Where you are, for example: ocean beach police').setRequired(true).setMaxLength(60)),
  new SlashCommandBuilder()
    .setName('cheats')
    .setDescription('GTA 6 cheat codes')
    .addStringOption((o) => o.setName('group').setDescription('Which cheats').setRequired(true).addChoices(...asChoices(CHEAT_GROUPS))),
  new SlashCommandBuilder().setName('news').setDescription('The latest GTA 6 news'),
];

const LISTS = { safe: 'safes', car: 'vehicles', weapon: 'weapons' };

const card = (title, url) => new EmbedBuilder().setColor(PINK).setTitle(title.slice(0, 256)).setURL(url).setFooter({ text: 'Data by Grand6 · grand6.dev' });
const text = (value) => String(value ?? '').slice(0, 1024);
const words = (value) => String(value).replaceAll('_', ' ');
const field = (name, value, inline = false) => ({ name, value: text(value), inline });
const money = (value) => (typeof value === 'number' ? `$${value.toLocaleString('en-US')}` : null);
const missing = (value) => ({ content: `Nothing found for "${value.slice(0, 100)}".` });

function safeAnswer(safe) {
  const embed = card(safe.name, `${SITE}/safes/${safe.slug}`).setDescription(`# \`${safe.attrs.code ?? 'no code known'}\``);
  if (safe.attrs.where) embed.addFields(field('Where', safe.attrs.where));
  if (safe.attrs.hint) embed.addFields(field('How to get it', safe.attrs.hint));
  return embed;
}

function factsAnswer(entry, folder) {
  const { attrs } = entry;
  const facts = [
    ['Type', entry.category && words(entry.category)],
    ['Made by', attrs.manufacturer],
    ['Price', money(attrs.price)],
    ['Where', attrs.location],
    ['Body', attrs.body_style],
    ['Chapter', attrs.chapter],
  ].filter(([, value]) => value !== undefined && value !== null && value !== '');
  const embed = card(entry.name, `${SITE}/${folder}/${entry.slug}`).addFields(facts.map(([name, value]) => field(name, value, true)));
  if (entry.summary) embed.setDescription(entry.summary.slice(0, 400));
  return embed;
}

/** Makes the reply of one command. `options` has getString, as the one of Discord. */
export async function answer(api, name, options) {
  if (name === 'safe' || name === 'car' || name === 'weapon') {
    const value = options.getString('name');
    const entry = pick(await api[LISTS[name]](), value);
    if (!entry) return missing(value);
    return { embeds: [name === 'safe' ? safeAnswer(entry) : factsAnswer(entry, LISTS[name])] };
  }
  if (name === 'nearest') {
    const what = options.getString('what');
    const from = options.getString('from');
    const start = (await api.search(from)).find((hit) => hit.position);
    if (!start) return { content: `I found no place with a position for "${from.slice(0, 100)}". Try a shop, a station or a landmark.` };
    const found = nearest(await api.places(what), start.position);
    if (!found.length) return missing(CATEGORIES[what] ?? what);
    const lines = found.map((place) => `**[${place.name}](${SITE}/places/${place.slug})** · ${Math.round(place.distance).toLocaleString('en-US')} m ${place.direction}${place.attrs.address ? `\n${place.attrs.address}` : ''}`);
    return { embeds: [card(`${CATEGORIES[what] ?? words(what)} near ${start.name}`, `${SITE}/map?show=${what}`).setDescription(lines.join('\n\n').slice(0, 4000))] };
  }
  if (name === 'cheats') {
    const group = options.getString('group');
    const found = (await api.cheats()).filter((cheat) => cheat.category === group);
    if (!found.length) return missing(group);
    const embed = card(`${CHEAT_GROUPS[group] ?? group} cheats`, `${SITE}/cheats`);
    embed.addFields(found.slice(0, 8).map((cheat) => field(cheat.name, [cheat.attrs.effect, cheat.attrs.playstation && `PlayStation: ${cheat.attrs.playstation}`, cheat.attrs.xbox && `Xbox: ${cheat.attrs.xbox}`].filter(Boolean).join('\n'))));
    const trophies = found.some((cheat) => cheat.attrs.disables_trophies) ? 'Cheats can switch off trophies.' : '';
    const more = found.length > 8 ? `${found.length - 8} more on [grand6.dev](${SITE}/cheats).` : '';
    if (trophies || more) embed.setDescription(`${trophies} ${more}`.trim());
    return { embeds: [embed] };
  }
  if (name === 'news') {
    const lines = (await api.news()).map((post) => `**[${post.title}](${SITE}/news/${post.slug})**\n${post.published_at.slice(0, 10)}${post.official ? ' · official' : ''}`);
    return { embeds: [card('Latest GTA 6 news', `${SITE}/news`).setDescription(lines.join('\n\n').slice(0, 4000) || 'No news yet.')] };
  }
  return { content: 'I do not know that command.' };
}

/** The list under a field while somebody types. */
export async function suggest(api, name, typed) {
  return LISTS[name] ? choices(await api[LISTS[name]](), typed) : [];
}

export function errorText(error) {
  if (error.status === 429) return `The free limit is used up. Try again in ${Math.ceil((error.retryAfter ?? 60) / 60)} minutes.`;
  return 'The data did not load. Try again in a minute.';
}

export async function onInteraction(api, interaction, log = console.error) {
  if (interaction.isAutocomplete()) {
    const list = await suggest(api, interaction.commandName, interaction.options.getFocused()).catch((error) => (log(error.message), []));
    await interaction.respond(list).catch((error) => log(error.message));
    return;
  }
  if (!interaction.isChatInputCommand()) return;
  try {
    // Gives the bot 15 minutes to answer instead of 3 seconds.
    await interaction.deferReply();
    // Without allowedMentions people could use the bot to ping others.
    await interaction.editReply({ ...(await answer(api, interaction.commandName, interaction.options)), allowedMentions: { parse: [] } });
  } catch (error) {
    log(error.message);
    await interaction.editReply({ content: errorText(error), allowedMentions: { parse: [] } }).catch(() => {});
  }
}
