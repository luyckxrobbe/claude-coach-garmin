import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";
import { loadBotConfig } from "../../src/bot/config.js";

describe("Bot Config", () => {
  const originalEnv = process.env;

  beforeEach(() => {
    process.env = { ...originalEnv };
  });

  afterEach(() => {
    process.env = originalEnv;
  });

  it("should throw if TELEGRAM_BOT_TOKEN is missing", () => {
    delete process.env.TELEGRAM_BOT_TOKEN;
    process.env.ANTHROPIC_API_KEY = "test-key";
    expect(() => loadBotConfig()).toThrow("TELEGRAM_BOT_TOKEN");
  });

  it("should throw if ANTHROPIC_API_KEY is missing", () => {
    process.env.TELEGRAM_BOT_TOKEN = "test-token";
    delete process.env.ANTHROPIC_API_KEY;
    expect(() => loadBotConfig()).toThrow("ANTHROPIC_API_KEY");
  });

  it("should load config with defaults", () => {
    process.env.TELEGRAM_BOT_TOKEN = "test-token";
    process.env.ANTHROPIC_API_KEY = "test-key";

    const config = loadBotConfig();

    expect(config.telegramToken).toBe("test-token");
    expect(config.anthropicApiKey).toBe("test-key");
    expect(config.model).toBe("claude-sonnet-4-20250514");
    expect(config.maxContextMessages).toBe(50);
    expect(config.dbPath).toContain("coach.db");
  });

  it("should allow overriding model via env", () => {
    process.env.TELEGRAM_BOT_TOKEN = "test-token";
    process.env.ANTHROPIC_API_KEY = "test-key";
    process.env.CLAUDE_MODEL = "claude-opus-4-20250514";

    const config = loadBotConfig();
    expect(config.model).toBe("claude-opus-4-20250514");
  });

  it("should allow overriding context messages via env", () => {
    process.env.TELEGRAM_BOT_TOKEN = "test-token";
    process.env.ANTHROPIC_API_KEY = "test-key";
    process.env.MAX_CONTEXT_MESSAGES = "100";

    const config = loadBotConfig();
    expect(config.maxContextMessages).toBe(100);
  });
});
