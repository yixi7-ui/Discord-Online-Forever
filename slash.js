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

// The parts of a command that we set, in one shape for both our definition and
// Discord's copy. Discord leaves out false and empty fields.
function comparable(command) {
  const option = (o) => [o.type, o.name, o.description, Boolean(o.required),
    o.channel_types || [], o.min_length ?? null, o.max_length ?? null];
  return JSON.stringify([command.description, command.default_member_permissions ?? null,
    (command.options || []).map(option)]);
}

function isUnchanged(command, existing) {
  return comparable(command) === comparable(existing) &&
    (existing.dm_permission === undefined || existing.dm_permission === command.dm_permission);
}

const isSlashCommand = (name) => (c) => c.name === name && (c.type || 1) === 1;

// Creates or updates the global commands that differ from what Discord has.
// Other registered commands are left alone. Returns the names now registered.
async function registerGlobally(bot, commands) {
  let existing = [];
  try {
    existing = await bot.getCommands();
  } catch (err) {
    console.error("Could not list the registered commands, so registering all of them:", describeError(err));
  }

  const registered = [];
  for (const command of commands) {
    const { name } = command;
    const current = existing.find(isSlashCommand(name));
    if (current && isUnchanged(command, current)) {
      console.log(`The global /${name} command is already up to date.`);
      registered.push(name);
      continue;
    }
    try {
      await bot.createCommand({ ...command });
      console.log(`Registered the global /${name} slash command.`);
      registered.push(name);
    } catch (err) {
      console.error(`Could not register /${name}:`, describeError(err));
    }
  }
  return registered;
}

// A server-only copy of a global command is listed twice in that server, so remove it.
async function removeServerCopies(bot, names) {
  for (const guild of bot.guilds.values()) {
    try {
      const copies = await bot.getGuildCommands(guild.id);
      for (const name of names) {
        const copy = copies.find(isSlashCommand(name));
        if (!copy) continue;
        await bot.deleteGuildCommand(guild.id, copy.id);
        console.log(`Removed the duplicate server-only /${name} command from server ${guild.id}.`);
      }
    } catch (err) {
      console.error(`Could not check server ${guild.id} for duplicate commands:`, describeError(err));
    }
  }
}

// The commands waiting to be registered for each bot.
const pending = new WeakMap();

// Adds a slash command to an existing Eris client without changing how it connects.
function setupCommand(bot, definition) {
  bot.on("interactionCreate", (interaction) => handleInteraction(bot, interaction, definition));

  let commands = pending.get(bot);
  if (!commands) {
    pending.set(bot, commands = []);
    bot.once("ready", async () => {
      if (!bot.user.bot) {
        console.warn("Slash commands are disabled: `token` is not a bot token, and only bot applications can have them.");
        return;
      }
      await removeServerCopies(bot, await registerGlobally(bot, commands));
    });
  }
  commands.push(definition.command);
}

module.exports = { STRING, channelOption, UserError, describeError, resolveDestination, setupCommand };
