import { Bot } from "grammy";
import type { BotConfig } from "./config.js";
import { Coach } from "./coach.js";
import { savePlan, getActivePlan, clearMessages } from "./db.js";
import { log } from "../lib/logging.js";

const MAX_TELEGRAM_LENGTH = 4096;

function splitMessage(text: string): string[] {
  if (text.length <= MAX_TELEGRAM_LENGTH) return [text];

  const chunks: string[] = [];
  let remaining = text;

  while (remaining.length > 0) {
    if (remaining.length <= MAX_TELEGRAM_LENGTH) {
      chunks.push(remaining);
      break;
    }

    // Split at last paragraph break within limit
    let splitAt = remaining.lastIndexOf("\n\n", MAX_TELEGRAM_LENGTH);
    if (splitAt === -1 || splitAt < 100) {
      // Fall back to line break
      splitAt = remaining.lastIndexOf("\n", MAX_TELEGRAM_LENGTH);
    }
    if (splitAt === -1 || splitAt < 100) {
      // Fall back to hard cut
      splitAt = MAX_TELEGRAM_LENGTH;
    }

    chunks.push(remaining.slice(0, splitAt));
    remaining = remaining.slice(splitAt).trimStart();
  }

  return chunks;
}

export function createBot(config: BotConfig): Bot {
  const bot = new Bot(config.telegramToken);
  const coach = new Coach(config);

  // /start — Welcome
  bot.command("start", async (ctx) => {
    await ctx.reply(
      "Hey! I'm your personal endurance coach.\n\n" +
        "You can chat with me about your training, ask me to analyze a session, " +
        "or discuss plan adjustments.\n\n" +
        "Commands:\n" +
        "/plan — Current plan overview\n" +
        "/week — This week's workouts\n" +
        "/loadplan — Upload a training plan\n" +
        "/reset — Clear conversation history\n\n" +
        "Or just send me a message — I'm here to help."
    );
  });

  // /plan — Quick plan overview via coach
  bot.command("plan", async (ctx) => {
    await ctx.replyWithChatAction("typing");
    const response = await coach.chat(
      ctx.chat.id,
      "Give me a quick overview of my current training plan — where am I, what phase, how many weeks to go?"
    );
    for (const chunk of splitMessage(response)) {
      await ctx.reply(chunk);
    }
  });

  // /week — This week's plan via coach
  bot.command("week", async (ctx) => {
    await ctx.replyWithChatAction("typing");
    const response = await coach.chat(
      ctx.chat.id,
      "What's on the schedule this week? List each day's workouts briefly."
    );
    for (const chunk of splitMessage(response)) {
      await ctx.reply(chunk);
    }
  });

  // /loadplan — Instructions
  bot.command("loadplan", async (ctx) => {
    const existing = getActivePlan(ctx.chat.id);
    const status = existing
      ? `You currently have a plan loaded: "${existing.name}". Uploading a new one will replace it.\n\n`
      : "";
    await ctx.reply(
      status +
        "Send me your training plan as a .json file and I'll load it.\n\n" +
        "This is the JSON file created by the claude-coach skill " +
        "(e.g., ironman-703-oceanside-2026-03-29.json)."
    );
  });

  // /reset — Clear conversation
  bot.command("reset", async (ctx) => {
    clearMessages(ctx.chat.id);
    await ctx.reply(
      "Conversation history cleared. Your training plan is still loaded — " +
        "I just won't remember our earlier chats."
    );
  });

  // File upload — Load plan from JSON
  bot.on("message:document", async (ctx) => {
    const doc = ctx.message.document;
    if (!doc.file_name?.endsWith(".json")) {
      await ctx.reply("I can only load .json training plan files.");
      return;
    }

    await ctx.replyWithChatAction("typing");

    try {
      const file = await ctx.api.getFile(doc.file_id);
      const url = `https://api.telegram.org/file/bot${config.telegramToken}/${file.file_path}`;
      const response = await fetch(url);
      const text = await response.text();

      // Validate it's a training plan
      const plan = JSON.parse(text);
      if (!plan.meta?.event || !plan.weeks) {
        await ctx.reply(
          "This doesn't look like a claude-coach training plan. " +
            "It should have 'meta' and 'weeks' fields."
        );
        return;
      }

      const name = plan.meta.event || doc.file_name;
      savePlan(ctx.chat.id, name, text);

      await ctx.reply(
        `Plan loaded: ${plan.meta.event}\n` +
          `Event date: ${plan.meta.eventDate}\n` +
          `${plan.meta.totalWeeks} weeks of training\n\n` +
          "I'm ready to coach. Ask me anything about your plan, " +
          "report a completed session, or request adjustments."
      );
    } catch (err) {
      log.error(`Failed to load plan: ${(err as Error).message}`);
      await ctx.reply(
        "Failed to load that file. Make sure it's valid JSON from the claude-coach skill."
      );
    }
  });

  // Regular text messages — Chat with coach
  bot.on("message:text", async (ctx) => {
    await ctx.replyWithChatAction("typing");

    try {
      const response = await coach.chat(ctx.chat.id, ctx.message.text);

      for (const chunk of splitMessage(response)) {
        await ctx.reply(chunk);
      }
    } catch (err) {
      log.error(`Coach error: ${(err as Error).message}`);
      await ctx.reply("Sorry, I hit an error processing that. Try again in a moment.");
    }
  });

  // Error handler
  bot.catch((err) => {
    log.error(`Bot error: ${err.message}`);
  });

  return bot;
}
