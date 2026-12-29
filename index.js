'use strict';

const Eris = require('eris');

// Exit (so Railway restarts the service) if Discord stays unreachable this long.
const OFFLINE_LIMIT_MS = 5 * 60 * 1000;

// Gateway close codes that reconnecting cannot fix.
const FATAL_CODES = {
  4004: 'Authentication failed. Check that DISCORD_TOKEN is a valid bot token.',
  4010: 'Invalid shard.',
  4011: 'The bot is in too many servers for a single shard.',
  4013: 'Invalid intents.',
  4014: 'Disallowed intents. Check the intents in the Discord Developer Portal.',
};

const token = (process.env.DISCORD_TOKEN || '').trim().replace(/^Bot\s+/i, '');

function format(value) {
  const text = value instanceof Error ? value.stack || value.message : String(value);
  // Eris puts the token in some error messages, so it is removed from every log line.
  return token ? text.split(token).join('[redacted]') : text;
}

function log(message) {
  console.log(`${new Date().toISOString()} INFO  ${format(message)}`);
}

function logError(message, error) {
  const detail = error === undefined ? '' : ` ${format(error)}`;
  console.error(`${new Date().toISOString()} ERROR ${format(message)}${detail}`);
}

if (!token) {
  logError('DISCORD_TOKEN is not set. Add your bot token to the service variables.');
  process.exit(1);
}

const bot = new Eris(`Bot ${token}`, {
  intents: ['guilds'],
  autoreconnect: true,
  // One shard, so no authenticated lookup is needed before connecting and a bad
  // token is reported by the gateway instead of being retried.
  maxShards: 1,
  shardConcurrency: 1,
  // Used when the first connection attempt fails.
  reconnectDelay: (lastDelay, attempts) => {
    const delay = Math.min(1000 * 2 ** attempts, 30000);
    logError(`Could not reach Discord. Retrying in ${delay / 1000}s.`);
    return delay;
  },
});

let offlineTimer = null;
let shuttingDown = false;

function markOffline() {
  if (offlineTimer || shuttingDown) return;
  offlineTimer = setTimeout(() => {
    logError(`Offline for ${OFFLINE_LIMIT_MS / 60000} minutes. Exiting so the service restarts.`);
    process.exit(1);
  }, OFFLINE_LIMIT_MS);
}

function markOnline() {
  clearTimeout(offlineTimer);
  offlineTimer = null;
}

bot.on('ready', () => {
  log(`Logged in as ${bot.user.username} (${bot.user.id}), in ${bot.guilds.size} server(s).`);
});

bot.on('shardReady', (id) => {
  markOnline();
  log(`Shard ${id} is online.`);
});

bot.on('shardResume', (id) => {
  markOnline();
  log(`Shard ${id} reconnected and resumed its session.`);
});

bot.on('shardDisconnect', (error, id) => {
  if (shuttingDown) return;
  const fatal = error && FATAL_CODES[error.code];
  if (fatal) {
    logError(fatal);
    process.exit(1);
  }
  markOffline();
  logError(`Shard ${id} disconnected. Reconnecting.`, error ? error.message : undefined);
});

bot.on('warn', (message) => log(`Warning: ${format(message)}`));
bot.on('error', (error) => logError('Discord error:', error));

function shutdown(signal) {
  if (shuttingDown) return;
  shuttingDown = true;
  log(`Received ${signal}. Disconnecting from Discord.`);
  markOnline();
  bot.disconnect({ reconnect: false });
  // Give the close frame a moment to be sent.
  setTimeout(() => {
    log('Shutdown complete.');
    process.exit(0);
  }, 1000);
}

process.on('SIGTERM', () => shutdown('SIGTERM'));
process.on('SIGINT', () => shutdown('SIGINT'));

process.on('uncaughtException', (error) => {
  logError('Uncaught exception:', error);
  process.exit(1);
});
process.on('unhandledRejection', (reason) => {
  logError('Unhandled rejection:', reason);
  process.exit(1);
});

log(`Starting bot (Node ${process.version}).`);
markOffline();
bot.connect().catch((error) => {
  logError('Failed to connect:', error);
  process.exit(1);
});
