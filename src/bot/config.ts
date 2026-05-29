import { homedir } from "os";
import { join } from "path";

export interface BotConfig {
  telegramToken: string;
  anthropicApiKey: string;
  model: string;
  dbPath: string;
  maxContextMessages: number;
}

export function loadBotConfig(): BotConfig {
  const telegramToken = process.env.TELEGRAM_BOT_TOKEN;
  const anthropicApiKey = process.env.ANTHROPIC_API_KEY;

  if (!telegramToken) {
    throw new Error("TELEGRAM_BOT_TOKEN is required. Get one from @BotFather on Telegram.");
  }
  if (!anthropicApiKey) {
    throw new Error("ANTHROPIC_API_KEY is required. Get one from console.anthropic.com.");
  }

  return {
    telegramToken,
    anthropicApiKey,
    model: process.env.CLAUDE_MODEL || "claude-sonnet-4-20250514",
    dbPath: process.env.COACH_DB_PATH || join(homedir(), ".claude-coach", "coach.db"),
    maxContextMessages: parseInt(process.env.MAX_CONTEXT_MESSAGES || "50", 10),
  };
}
