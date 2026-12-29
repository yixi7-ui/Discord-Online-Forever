// The /embed slash command: sends a custom embed to a chosen channel.

const { Permissions } = require("eris").Constants;
const { STRING, channelOption, UserError, resolveDestination, setupCommand } = require("./slash.js");

const WHITE = 0xffffff;

const command = {
  name: "embed",
  description: "Send a custom embed to a channel",
  dm_permission: false,
  default_member_permissions: String(Permissions.manageMessages),
  options: [
    channelOption,
    { type: STRING, name: "title", description: "Embed title", required: true, max_length: 256 },
    { type: STRING, name: "description", description: "Message content", required: true, max_length: 4096 },
    { type: STRING, name: "color", description: "HEX color, e.g. #5865F2 (default white)", max_length: 7 },
    { type: STRING, name: "image", description: "Image URL", max_length: 2048 },
    { type: STRING, name: "thumbnail", description: "Thumbnail URL", max_length: 2048 },
    { type: STRING, name: "footer", description: "Footer text", max_length: 2048 },
    { type: STRING, name: "url", description: "Link opened when the title is clicked", max_length: 2048 }
  ]
};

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

async function sendEmbed(bot, interaction, options) {
  const channel = await resolveDestination(bot, interaction, options.channel,
    ["viewChannel", "sendMessages", "embedLinks", "manageMessages"], ["viewChannel", "sendMessages", "embedLinks"]);

  await bot.createMessage(channel.id, {
    embeds: [buildEmbed(options)],
    allowedMentions: { everyone: false, roles: false, users: false }
  });
  return `Embed sent to <#${channel.id}>.`;
}

function setupEmbedCommand(bot) {
  setupCommand(bot, {
    command,
    run: sendEmbed,
    failureMessage: "Discord did not accept the embed. Check the channel permissions and URLs, then try again."
  });
}

module.exports = { setupEmbedCommand, command, buildEmbed };
