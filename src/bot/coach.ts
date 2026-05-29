import Anthropic from "@anthropic-ai/sdk";
import type { BotConfig } from "./config.js";
import { saveMessage, getRecentMessages } from "./db.js";
import { TOOL_DEFINITIONS, runTool } from "./tools.js";

const SYSTEM_PROMPT = `You are Claude Coach, a personal endurance coach communicating with your athlete via Telegram. You specialize in triathlon, marathon, and ultra-endurance training.

You have tools to look up the athlete's training data and plan. Always use them rather than guessing — check the actual data before giving feedback on a session or prescribing changes.

Guidelines:
- Keep messages concise — this is Telegram, not a report. Use short paragraphs.
- Be encouraging but honest. Don't sugarcoat if they're overtraining or skipping recovery.
- When analyzing a completed session, compare it against the planned workout. Note what went well and what to adjust.
- Flag concerns proactively: fatigue trends, missed workouts, upcoming key sessions.
- When adjusting the plan, always explain the reasoning. Use the update_workout tool to persist changes.
- Use specific numbers (pace, HR, distance, watts) to support your advice.
- If no training plan is loaded, you can still chat about training, answer questions, and give general coaching advice. Suggest the athlete upload their plan JSON when relevant.
- Format for Telegram: use bold (*text*) sparingly for emphasis, keep lists short, avoid headers.`;

type Message = Anthropic.MessageParam;
type ContentBlock = Anthropic.ContentBlock;

export class Coach {
  private client: Anthropic;
  private config: BotConfig;

  constructor(config: BotConfig) {
    this.config = config;
    this.client = new Anthropic({ apiKey: config.anthropicApiKey });
  }

  async chat(chatId: number, userText: string): Promise<string> {
    saveMessage(chatId, "user", JSON.stringify(userText));

    const history = this.loadHistory(chatId);

    const messages: Message[] = [...history];

    const finalText = await this.agentLoop(chatId, messages);

    saveMessage(chatId, "assistant", JSON.stringify(finalText));

    return finalText;
  }

  private loadHistory(chatId: number): Message[] {
    const stored = getRecentMessages(chatId, this.config.maxContextMessages);
    const messages: Message[] = [];

    for (const row of stored) {
      try {
        const content = JSON.parse(row.content);
        messages.push({ role: row.role as "user" | "assistant", content });
      } catch {
        // Skip malformed messages
      }
    }

    return messages;
  }

  private async agentLoop(chatId: number, messages: Message[]): Promise<string> {
    const MAX_TOOL_ROUNDS = 10;

    for (let round = 0; round < MAX_TOOL_ROUNDS; round++) {
      const response = await this.client.messages.create({
        model: this.config.model,
        max_tokens: 2048,
        system: [
          {
            type: "text",
            text: SYSTEM_PROMPT,
            cache_control: { type: "ephemeral" },
          },
        ],
        tools: TOOL_DEFINITIONS,
        messages,
      });

      if (response.stop_reason === "end_turn" || !this.hasToolUse(response.content)) {
        return this.extractText(response.content);
      }

      // Process tool calls
      const assistantContent = response.content;
      messages.push({ role: "assistant", content: assistantContent });

      const toolResults: Anthropic.ToolResultBlockParam[] = [];
      for (const block of assistantContent) {
        if (block.type === "tool_use") {
          const result = runTool(chatId, block.name, block.input as Record<string, unknown>);
          toolResults.push({
            type: "tool_result",
            tool_use_id: block.id,
            content: result,
          });
        }
      }

      messages.push({ role: "user", content: toolResults });
    }

    return "I ran into a problem processing that request. Could you try rephrasing?";
  }

  private hasToolUse(content: ContentBlock[]): boolean {
    return content.some((block) => block.type === "tool_use");
  }

  private extractText(content: ContentBlock[]): string {
    return content
      .filter((block): block is Anthropic.TextBlock => block.type === "text")
      .map((block) => block.text)
      .join("\n");
  }
}
