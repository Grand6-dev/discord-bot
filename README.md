![Grand6 Discord bot with the reply to /safe](.github/assets/banner.png)

# GTA 6 Discord bot

[![CI](https://github.com/Grand6-dev/discord-bot/actions/workflows/ci.yml/badge.svg)](https://github.com/Grand6-dev/discord-bot/actions/workflows/ci.yml)
[![Licence: MIT](https://img.shields.io/badge/licence-MIT-222c36)](LICENSE)

Slash commands for your Discord server, with data from the [Grand6 API](https://developers.grand6.dev).

| Command | What it answers |
| --- | --- |
| `/safe` | A safe or door code, where it is and how to get it. Suggests names while you type |
| `/car` | A vehicle with its type and maker. Suggests names |
| `/weapon` | A weapon with price and where to get it. Suggests names |
| `/nearest` | The three nearest gas stations, gun shops, bars and more to a place, with distance and direction |
| `/cheats` | Cheat codes for PlayStation and Xbox by group |
| `/news` | The latest news |

![Two replies of the bot](.github/assets/replies.png)

The picture shows the real messages that the bot built from the live API on 2026-12-23, drawn outside Discord. Discord shows the same content as embeds.

## Start it

1. Create an application in the [Discord developer portal](https://discord.com/developers/applications), open "Bot" and copy the token.
2. Under "OAuth2" choose the scopes `bot` and `applications.commands`, open the address it gives you and add the bot to your server.
3. You need Node.js 22.9 or newer:

```sh
git clone https://github.com/Grand6-dev/discord-bot && cd discord-bot
cp .env.example .env   # put the token into it
npm install && npm start
```

Set `GUILD_ID` in `.env` to see the commands on your server at once. Without it they are registered for all servers, which can take a while.

### With Docker

```sh
docker build -t gta6-bot . && docker run -d --env-file .env gta6-bot
```

## Limits

The bot loads each list once and keeps it, so typing in a command costs no requests. Without a key it has 30 requests an hour. Put [a free key](https://developers.grand6.dev/account/keys) into `GRAND6_KEY` for a server with many members.

Only need one command to copy into your own bot? See [examples/discord-command](https://github.com/Grand6-dev/examples/tree/main/discord-command).

## Licence

The code is under the [MIT licence](LICENSE). The data has its own licences: show "Data by Grand6" with a link to <https://grand6.dev> where people see it. The [licence page](https://developers.grand6.dev/licence) has the details.

Grand6 is a fan project. It is not connected to Rockstar Games or Take-Two Interactive.
