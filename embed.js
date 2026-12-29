// The /embed slash command: sends a custom embed to a chosen channel.

const { Permissions } = require("eris").Constants;

const EPHEMERAL = 64;
const STRING = 3;
const CHANNEL = 7;
const TEXT_CHANNEL = 0;
const ANNOUNCEMENT_CHANNEL = 5;
const WHITE = 0xffffff;

const command = {
  name: "embed",
  description: "Send a custom embed to a channel",
  dm_permission: false,
  default_member_permissions: String(Permissions.manageMessages),
  options: [
    { type: CHANNEL, name: "channel", description: "Destination channel", required: true, channel_types: [TEXT_CHANNEL, ANNOUNCEMENT_CHANNEL] },
    { type: STRING, name: "title", description: "Embed title", required: true, max_length: 256 },
    { type: STRING, name: "description", description: "Message content", required: true, max_length: 4096 },
    { type: STRING, name: "color", description: "HEX color, e.g. #5865F2 (default white)", max_length: 7 },
    { type: STRING, name: "image", description: "Image URL", max_length: 2048 },
    { type: STRING, name: "thumbnail", description: "Thumbnail URL", max_length: 2048 },
    { type: STRING, name: "footer", description: "Footer text", max_length: 2048 },
    { type: STRING, name: "url", description: "Link opened when the title is clicked", max_length: 2048 }
  ]
};

// An error whose message is safe to show to the person running the command.
class UserError extends Error {}

function parseColor(value) {
  if (value === undefined) return WHITE;
  const match = /^#?([0-9a-f]{6}|[0-9a-f]{3})$/i.exec(value.trim());
  if (!match) throw new UserError("Invalid color. Use a HEX value such as `#FF8800` or `#F80`.");
  let hex = match[1];
  if (hex.length === 3) hex = hex.replace(/./g, "$&$&");
  return parseInt(hex, 16);
}

function parseUrl(value, name) {
  if (value === undefined) return undefined;
  let parsed;
  try {
    parsed = new URL(value.trim());
  } catch {
    parsed = null;
  }
  if (!parsed || !["http:", "https:"].includes(parsed.protocol) || !parsed.hostname.includes(".") ||
      parsed.username || parsed.password || parsed.href.length > 2048) {
    throw new UserError(`Invalid \`${name}\` URL. Use a full address starting with http:// or https://.`);
  }
  return parsed.href;
}

function buildEmbed(options) {
  const title = options.title.trim();
  const description = options.description.trim();
  const footer = options.footer && options.footer.trim();
  if (!title || !description) throw new UserError("Title and description cannot be blank.");
  if (title.length + description.length + (footer || "").length > 6000) {
    throw new UserError("Title, description and footer together must be 6000 characters or fewer.");
  }

  const embed = { title, description, color: parseColor(options.color) };
  const url = parseUrl(options.url, "url");
  const image = parseUrl(options.image, "image");
  const thumbnail = parseUrl(options.thumbnail, "thumbnail");
  if (url) embed.url = url;
  if (image) embed.image = { url: image };
  if (thumbnail) embed.thumbnail = { url: thumbnail };
  if (footer) embed.footer = { text: footer };
  return embed;
}

function missingPermissions(channel, member, required) {
  const permissions = channel.permissionsOf(member);
  return required.filter((name) => !permissions.has(name));
}

async function sendEmbed(bot, interaction) {
  const options = Object.fromEntries((interaction.data.options || []).map((o) => [o.name, o.value]));
  const guild = bot.guilds.get(interaction.guildID);
  if (!guild || !interaction.member) {
    throw new UserError("This command only works in a server the bot has been added to.");
  }

  // Looking the channel up in this guild also blocks sending to other servers.
  const channel = guild.channels.get(options.channel);
  if (!channel) throw new UserError("I can't find that channel. Make sure I can see it.");
  if (channel.type !== TEXT_CHANNEL && channel.type !== ANNOUNCEMENT_CHANNEL) {
    throw new UserError("Choose a text or announcement channel.");
  }

  const userMissing = missingPermissions(channel, interaction.member,
    ["viewChannel", "sendMessages", "embedLinks", "manageMessages"]);
  if (userMissing.length) {
    throw new UserError(`You are missing permissions in <#${channel.id}>: ${userMissing.join(", ")}.`);
  }

  const me = guild.members.get(bot.user.id) || await bot.getRESTGuildMember(guild.id, bot.user.id);
  const botMissing = missingPermissions(channel, me, ["viewChannel", "sendMessages", "embedLinks"]);
  if (botMissing.length) {
    throw new UserError(`I am missing permissions in <#${channel.id}>: ${botMissing.join(", ")}.`);
  }

  await bot.createMessage(channel.id, {
    embeds: [buildEmbed(options)],
    allowedMentions: { everyone: false, roles: false, users: false }
  });
  return `Embed sent to <#${channel.id}>.`;
}

async function handleInteraction(bot, interaction) {
  if (!interaction.data || interaction.data.name !== command.name || interaction.type !== 2) return;

  try {
    // Acknowledge first: Discord drops interactions not answered within 3 seconds.
    await interaction.defer(EPHEMERAL);

    let reply;
    try {
      reply = await sendEmbed(bot, interaction);
    } catch (err) {
      if (err instanceof UserError) {
        reply = err.message;
      } else {
        console.error("/embed failed:", err);
        reply = "Discord did not accept the embed. Check the channel permissions and URLs, then try again.";
      }
    }
    await interaction.editOriginalMessage({ content: reply, allowedMentions: {} });
  } catch (err) {
    console.error("Could not respond to /embed:", err);
  }
}

// Adds /embed to an existing Eris client without changing how it connects.
function setupEmbedCommand(bot) {
  bot.on("interactionCreate", (interaction) => handleInteraction(bot, interaction));

  bot.once("ready", async () => {
    if (!bot.user.bot) {
      console.warn("/embed is disabled: `token` is not a bot token, and only bot applications can have slash commands.");
      return;
    }
    try {
      // Creates or updates only /embed; other registered commands are left alone.
      await bot.createCommand(command);
      console.log("Registered the /embed slash command.");
    } catch (err) {
      console.error("Could not register /embed:", err);
    }
  });
}

module.exports = { setupEmbedCommand, command, buildEmbed };
