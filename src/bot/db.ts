import { readFileSync } from "fs";
import { dirname, join } from "path";
import { fileURLToPath } from "url";
import { execute, initDatabase, queryJson, runScript } from "../db/client.js";
import { migrate as migrateBase } from "../db/migrate.js";
import { ensureConfigDir } from "../lib/config.js";

const __dirname = dirname(fileURLToPath(import.meta.url));

function escapeString(str: string | null | undefined): string {
  if (str == null) return "NULL";
  return `'${str.replace(/'/g, "''")}'`;
}

export async function initBotDb(): Promise<void> {
  ensureConfigDir();
  await initDatabase();
  migrateBase();
  const botSchema = readFileSync(join(__dirname, "schema.sql"), "utf-8");
  runScript(botSchema);
}

// -- Messages --

export interface StoredMessage {
  role: string;
  content: string;
}

export function saveMessage(chatId: number, role: string, content: string): void {
  execute(
    `INSERT INTO messages (chat_id, role, content) VALUES (${chatId}, ${escapeString(role)}, ${escapeString(content)})`
  );
}

export function getRecentMessages(chatId: number, limit: number): StoredMessage[] {
  const rows = queryJson<{ role: string; content: string }>(
    `SELECT role, content FROM messages WHERE chat_id = ${chatId} ORDER BY id DESC LIMIT ${Math.floor(limit)}`
  );
  return rows.reverse();
}

export function clearMessages(chatId: number): void {
  execute(`DELETE FROM messages WHERE chat_id = ${chatId}`);
}

// -- Plans --

export interface StoredPlan {
  id: number;
  name: string;
  plan_json: string;
}

export function savePlan(chatId: number, name: string, planJson: string): void {
  execute(`UPDATE plans SET active = 0 WHERE chat_id = ${chatId}`);
  execute(
    `INSERT INTO plans (chat_id, name, plan_json, active) VALUES (${chatId}, ${escapeString(name)}, ${escapeString(planJson)}, 1)`
  );
}

export function getActivePlan(chatId: number): StoredPlan | null {
  const rows = queryJson<StoredPlan>(
    `SELECT id, name, plan_json FROM plans WHERE chat_id = ${chatId} AND active = 1 ORDER BY id DESC LIMIT 1`
  );
  return rows.length > 0 ? rows[0] : null;
}

export function updatePlanJson(planId: number, planJson: string): void {
  execute(
    `UPDATE plans SET plan_json = ${escapeString(planJson)}, updated_at = datetime('now') WHERE id = ${planId}`
  );
}
