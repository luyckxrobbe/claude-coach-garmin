import { loadBotConfig } from "./config.js";
import { initBotDb } from "./db.js";
import { createBot } from "./telegram.js";
import { log } from "../lib/logging.js";

export async function startBot(): Promise<void> {
  log.box("Claude Coach — Telegram Bot");

  const config = loadBotConfig();
  log.info(`Model: ${config.model}`);
  log.info(`DB: ${config.dbPath}`);
  log.info(`Context window: last ${config.maxContextMessages} messages`);

  await initBotDb();
  log.success("Database initialized");

  const bot = createBot(config);

  const shutdown = () => {
    log.info("Shutting down...");
    bot.stop();
    process.exit(0);
  };
  process.on("SIGINT", shutdown);
  process.on("SIGTERM", shutdown);

  log.start("Starting Telegram bot...");
  await bot.start({
    onStart: (botInfo) => {
      log.success(`Bot running as @${botInfo.username}`);
      log.ready("Send a message to start coaching");
    },
  });
}
