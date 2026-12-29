// Shared plumbing for the slash commands.

const EPHEMERAL = 64;
const STRING = 3;
const CHANNEL = 7;
const TEXT_CHANNEL = 0;
const ANNOUNCEMENT_CHANNEL = 5;

// The destination option shared by the commands that post a message.
const channelOption = {
  type: CHANNEL,
  name: "channel",
  description: "Destination channel",
  required: true,
  channel_types: [TEXT_CHANNEL, ANNOUNCEMENT_CHANNEL]
};

// An error whose message is safe to show to the person running the command.
class UserError extends Error {}

function missingPermissions(channel, member, required) {
  const permissions = channel.permissionsOf(member);
  return required.filter((name) => !permissions.has(name));
}

// Returns the chosen channel once both the user and the bot are allowed to post in it.
async function resolveDestination(bot, interaction, channelID, userNeeds, botNeeds) {
  const guild = bot.guilds.get(interaction.guildID);
  if (!guild || !interaction.member) {
    throw new UserError("This command only works in a server the bot has been added to.");
  }

  // Looking the channel up in this guild also blocks sending to other servers.
  const channel = guild.channels.get(channelID);
  if (!channel) throw new UserError("I can't find that channel. Make sure I can see it.");
  if (channel.type !== TEXT_CHANNEL && channel.type !== ANNOUNCEMENT_CHANNEL) {
    throw new UserError("Choose a text or announcement channel.");
  }

  const userMissing = missingPermissions(channel, interaction.member, userNeeds);
  if (userMissing.length) {
    throw new UserError(`You are missing permissions in <#${channel.id}>: ${userMissing.join(", ")}.`);
  }

  const me = guild.members.get(bot.user.id) || await bot.getRESTGuildMember(guild.id, bot.user.id);
  const botMissing = missingPermissions(channel, me, botNeeds);
  if (botMissing.length) {
    throw new UserError(`I am missing permissions in <#${channel.id}>: ${botMissing.join(", ")}.`);
  }
  return channel;
}

// Eris attaches the HTTP request, including the bot token header, to network errors.
// Log only the stack so printing an error never prints the token.
function describeError(err) {
  return (err && err.stack) || String(err);
}

async function handleInteraction(bot, interaction, { command, run, failureMessage }) {
  if (!interaction.data || interaction.data.name !== command.name || interaction.type !== 2) return;

  try {
    // Acknowledge first: Discord drops interactions not answered within 3 seconds.
    await interaction.defer(EPHEMERAL);

    let reply;
    try {
      const options = Object.fromEntries((interaction.data.options || []).map((o) => [o.name, o.value]));
      reply = await run(bot, interaction, options);
    } catch (err) {
      if (err instanceof UserError) {
        reply = err.message;
      } else {
        console.error(`/${command.name} failed:`, describeError(err));
        reply = failureMessage;
      }
    }
    await interaction.editOriginalMessage({ content: reply, allowedMentions: {} });
  } catch (err) {
    console.error(`Could not respond to /${command.name}:`, describeError(err));
  }
}

// Returns DISCORD_GUILD_ID if it is set and looks like a server ID.
function testGuildID() {
  const value = (process.env.DISCORD_GUILD_ID || "").trim();
  if (value && !/^\d{17,20}$/.test(value)) {
    // The value is not logged, in case a secret was pasted into the wrong variable.
    console.error("Ignoring DISCORD_GUILD_ID: it must be a server ID of 17 to 20 digits.");
    return "";
  }
  return value;
}

// Removes the all-servers copy of one command, so the test server does not list it twice.
async function removeGlobalCommand(bot, name) {
  try {
    const existing = (await bot.getCommands()).find((c) => c.name === name && (c.type || 1) === 1);
    if (!existing) return;
    await bot.deleteCommand(existing.id);
    console.log(`Removed the global /${name} command; it is now only in the test server.`);
  } catch (err) {
    console.error(`Could not remove the global /${name} command:`, describeError(err));
  }
}

// Creates or updates only this command; other registered commands are left alone.
async function register(bot, { command, useTestGuild }) {
  const { name } = command;
  const guildID = useTestGuild ? testGuildID() : "";
  try {
    if (guildID) {
      const { dm_permission, ...guildCommand } = command;
      await bot.createGuildCommand(guildID, guildCommand);
      console.log(`Registered the /${name} slash command in server ${guildID}.`);
      await removeGlobalCommand(bot, name);
    } else {
      await bot.createCommand({ ...command });
      console.log(`Registered the /${name} slash command.`);
    }
  } catch (err) {
    console.error(`Could not register /${name}${guildID ? ` in server ${guildID}` : ""}:`, describeError(err));
  }
}

// Adds a slash command to an existing Eris client without changing how it connects.
// With useTestGuild, DISCORD_GUILD_ID limits the command to that server.
function setupCommand(bot, definition) {
  const { name } = definition.command;
  bot.on("interactionCreate", (interaction) => handleInteraction(bot, interaction, definition));

  bot.once("ready", async () => {
    if (!bot.user.bot) {
      console.warn(`/${name} is disabled: \`token\` is not a bot token, and only bot applications can have slash commands.`);
      return;
    }
    await register(bot, definition);
  });
}

module.exports = { STRING, channelOption, UserError, describeError, resolveDestination, setupCommand };
