const Eris = require("eris");
const keep_alive = require('./keep_alive.js')
const { setupEmbedCommand } = require('./embed.js')
const { setupSayCommand } = require('./say.js')
const { describeError } = require('./slash.js')

// Replace TOKEN with your bot account's token
const bot = new Eris(process.env.token);

bot.on("error", (err) => {
  console.error(describeError(err)); // or your preferred logger
});

setupEmbedCommand(bot);
setupSayCommand(bot);

bot.connect(); // Get the bot to connect to Discord
