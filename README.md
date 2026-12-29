# Discord-Online-Forever
Keep ypou Discord profile online forever

1. Register Replit - https://Replit.com
2. Run on Replit - https://replit.com/new/github/Gunthersuper/Discord-Online-Forever
3. Get Token of your Discord:
  - Login to your Discord in the browser
  - Press: CTRL+SHITT+I or F12. Go to Network. Click some dialogue or some server
  - Find sciense. Go to Headers. In request headers find: authorization. Copy this token
4. Go to replit, secrets. make new secret. Key is token, and value is your token
5. Run the bot
6. Go to https://uptimerobot.com, register. Click: Add new moinitor
7. Monitor type is HTTP. Url is address you get on replit. Click create monitor (2 times)
8. Make sure the last session you was online


## /embed slash command

Sends a custom embed to a channel you choose. Only members with **Manage Messages** can use it, and the confirmation is visible only to you.

### Setup

Slash commands need a **bot account**. A personal account token (step 3 above) does not get `/embed`, and automating a personal account breaks Discord's Terms of Service.

1. Create an application at https://discord.com/developers/applications, open **Bot**, and copy its token.
2. Invite it with this link, replacing `APPLICATION_ID`:
   `https://discord.com/oauth2/authorize?client_id=APPLICATION_ID&scope=bot+applications.commands&permissions=19456`
3. In Railway, set the service variable `token` to the bot token. Never commit it.

The command is registered automatically at startup; the log shows `Registered the /embed slash command.`

### Options

| Option | Required | Description |
| --- | --- | --- |
| `channel` | yes | Text or announcement channel |
| `title` | yes | Embed title, up to 256 characters |
| `description` | yes | Message content, up to 4096 characters |
| `color` | no | HEX color such as `#5865F2` or `#F80`; default white |
| `image` | no | Image URL (http or https) |
| `thumbnail` | no | Thumbnail URL |
| `footer` | no | Footer text, up to 2048 characters |
| `url` | no | Link opened when the title is clicked |

Title, description and footer can total at most 6000 characters.

### Examples

```
/embed channel:#announcements title:Maintenance description:The server restarts at 20:00 UTC.
```

```
/embed channel:#news title:Version 2 is out description:Read what changed. color:#5865F2 url:https://example.com/changelog thumbnail:https://example.com/logo.png image:https://example.com/banner.png footer:The team
```

### Permissions

In the destination channel you need View Channel, Send Messages, Embed Links and Manage Messages. The bot needs View Channel, Send Messages and Embed Links. Mentions such as `@everyone` never ping.

## /say slash command

Sends a plain-text message to a text or announcement channel as the bot. It needs the same bot account setup as `/embed`, and is registered automatically at startup.

| Option | Required | Description |
| --- | --- | --- |
| `channel` | yes | Destination channel |
| `message` | yes | Text to send, up to 2000 characters |

Type `\n` for a new line (`\\n` sends a literal `\n`). Line breaks already in the text are kept.

```
/say channel:#general message:Server restarts at 20:00 UTC.\nSave your work.
```

In the destination channel you need View Channel, Send Messages and Manage Messages. The bot needs View Channel and Send Messages. `@everyone`, `@here` and role mentions never ping; mentions of individual users do. The confirmation or error is visible only to you.

### Test server

Set the `DISCORD_GUILD_ID` variable to a server ID (turn on Developer Mode, right-click the server, **Copy Server ID**) to register `/say` in that server only. The bot then removes the global `/say`, so other servers do not have it until you unset the variable. `/embed` and other commands are not affected. After unsetting it, the test server can list `/say` twice until you delete its copy.
