import { Client, Events, GatewayIntentBits } from 'discord.js';
import { createApi } from './api.mjs';
import { definitions, onInteraction } from './commands.mjs';

const { DISCORD_TOKEN, GUILD_ID, GRAND6_KEY } = process.env;
if (!DISCORD_TOKEN) {
  console.error('Set DISCORD_TOKEN to the token of your bot, in the environment or in a file .env.');
  process.exit(1);
}

const api = createApi({ key: GRAND6_KEY });
const client = new Client({ intents: [GatewayIntentBits.Guilds] });

client.once(Events.ClientReady, async (ready) => {
  await ready.application.commands.set(definitions, GUILD_ID || undefined);
  console.log(`Ready as ${ready.user.tag} with ${definitions.length} commands.`);
  // Loads the list that autocomplete needs first, so the first key press is fast.
  api.safes().catch((error) => console.error(error.message));
});
client.on(Events.InteractionCreate, (interaction) => onInteraction(api, interaction));
await client.login(DISCORD_TOKEN);
