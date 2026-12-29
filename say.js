// The /say slash command: sends a plain-text message to a chosen channel as the bot.

const { Permissions } = require("eris").Constants;
const { STRING, channelOption, UserError, resolveDestination, setupCommand } = require("./slash.js");

const MESSAGE_LIMIT = 2000;

const command = {
  name: "say",
  description: "Send a plain-text message as the bot",
  dm_permission: false,
  default_member_permissions: String(Permissions.manageMessages),
  options: [
    channelOption,
    // Longer than MESSAGE_LIMIT because each typed \n is two characters but sends as one.
    { type: STRING, name: "message", description: "Text to send. Type \\n for a new line.", required: true, max_length: 4000 }
  ]
};

// Discord's command box can't always take a line break, so a typed \n becomes one.
// \\n sends a literal \n.
function buildContent(message) {
  const content = message
    .replace(/(\\?)\\n/g, (match, escaped) => (escaped ? "\\n" : "\n"))
    .trim();
  if (!content) throw new UserError("The message cannot be blank.");
  // Discord counts characters, not UTF-16 units, so emoji count once.
  const length = [...content].length;
  if (length > MESSAGE_LIMIT) {
    throw new UserError(`The message is ${length} characters. The limit is ${MESSAGE_LIMIT}.`);
  }
  return content;
}

async function sendMessage(bot, interaction, options) {
  const channel = await resolveDestination(bot, interaction, options.channel,
    ["viewChannel", "sendMessages", "manageMessages"], ["viewChannel", "sendMessages"]);

  await bot.createMessage(channel.id, {
    content: buildContent(options.message),
    // No @everyone, @here or role pings. Mentions of individual users still notify them.
    allowedMentions: { everyone: false, roles: false, users: true }
  });
  return `Message sent to <#${channel.id}>.`;
}

function setupSayCommand(bot) {
  setupCommand(bot, {
    command,
    useTestGuild: true,
    run: sendMessage,
    failureMessage: "Discord did not accept the message. Check the channel permissions, then try again."
  });
}

module.exports = { setupSayCommand, command, buildContent };
