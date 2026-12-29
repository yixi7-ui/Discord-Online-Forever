# Discord-Online-Forever

Keeps a Discord **bot** online around the clock, running on Railway as a background worker.

It uses the official bot API, so it keeps a bot account online, not your personal account. Automating a personal account with its own token ("self-botting") breaks Discord's Terms of Service and can get the account banned.

## 1. Create the bot

1. Open the [Discord Developer Portal](https://discord.com/developers/applications) and create an application.
2. Under **Bot**, reset and copy the token. Treat it like a password.
3. Under **Installation** (or **OAuth2 > URL Generator**), create an invite link with the `bot` scope and add the bot to your server.

No privileged intents are needed.

## 2. Deploy on Railway

1. Create a service from this GitHub repository.
2. In the service's **Variables** tab, add `DISCORD_TOKEN`.
3. Deploy. The logs show `Logged in as <bot name>` when it is online.

No domain, port or health check is needed. `railway.json` sets the start command and restart policy, and Railway installs dependencies from `package-lock.json`. Leave [Serverless](https://docs.railway.com/reference/app-sleeping) off so the service is never put to sleep.

## Variables

| Name            | Required | Value                                    |
| --------------- | -------- | ---------------------------------------- |
| `DISCORD_TOKEN` | Yes      | The bot token from the Developer Portal. |

If you previously set a `token` variable, delete it. It is no longer read.

## Run locally

Requires Node.js 22 or newer.

```sh
npm ci
DISCORD_TOKEN=your-bot-token npm start
```

## Reconnects and restarts

- Dropped connections are reconnected automatically.
- If the bot stays offline for 5 minutes, or hits an error that reconnecting cannot fix (such as a bad token), it exits with an error.
- Railway restarts it after an error, up to 10 times. After fixing the cause, redeploy.
- On redeploy or stop, the bot disconnects cleanly.
