import type Anthropic from "@anthropic-ai/sdk";
import { queryJson } from "../db/client.js";
import { getActivePlan, updatePlanJson } from "./db.js";

function escapeString(str: string): string {
  return `'${str.replace(/'/g, "''")}'`;
}

// ============================================================================
// Tool Definitions (Claude API format)
// ============================================================================

export const TOOL_DEFINITIONS: Anthropic.Tool[] = [
  {
    name: "get_plan_overview",
    description:
      "Get an overview of the athlete's current training plan: event name, dates, current phase, week focus, and whether it's a recovery week.",
    input_schema: {
      type: "object" as const,
      properties: {},
      required: [],
    },
  },
  {
    name: "get_week_plan",
    description:
      "Get all planned workouts for a specific week. Returns each day with scheduled workouts including sport, type, duration, and description.",
    input_schema: {
      type: "object" as const,
      properties: {
        week_number: {
          type: "number",
          description: "Week number in the plan (1-based). Omit for the current week.",
        },
      },
      required: [],
    },
  },
  {
    name: "get_recent_activities",
    description:
      "Get recent completed activities from the athlete's Garmin/Strava data. Returns activity type, distance, duration, heart rate, and training load.",
    input_schema: {
      type: "object" as const,
      properties: {
        days: {
          type: "number",
          description: "Number of days to look back. Default: 7.",
        },
        sport_type: {
          type: "string",
          description: "Filter by sport type (Run, Ride, Swim, Trail Run, etc.). Omit for all.",
        },
      },
      required: [],
    },
  },
  {
    name: "get_activity_detail",
    description:
      "Get full details for a specific activity: distance, duration, pace, heart rate, power, cadence, elevation, and raw JSON data.",
    input_schema: {
      type: "object" as const,
      properties: {
        activity_id: {
          type: "number",
          description: "The activity ID.",
        },
      },
      required: ["activity_id"],
    },
  },
  {
    name: "update_workout",
    description:
      "Update a specific day's workout(s) in the training plan. Use when adjusting the plan based on athlete feedback, fatigue, injury, or schedule changes.",
    input_schema: {
      type: "object" as const,
      properties: {
        date: {
          type: "string",
          description: "The date to update (YYYY-MM-DD).",
        },
        workouts: {
          type: "array",
          description: "The updated workout(s) for this day.",
          items: {
            type: "object",
            properties: {
              sport: { type: "string", description: "swim, bike, run, strength, rest" },
              type: {
                type: "string",
                description: "e.g. tempo, intervals, long, recovery, technique, rest",
              },
              name: { type: "string" },
              description: { type: "string" },
              durationMinutes: { type: "number" },
              humanReadable: { type: "string", description: "Workout details in readable format" },
            },
            required: ["sport", "name"],
          },
        },
        reason: {
          type: "string",
          description: "Brief explanation of why this change is being made.",
        },
      },
      required: ["date", "workouts", "reason"],
    },
  },
  {
    name: "get_athlete_profile",
    description:
      "Get the athlete's profile: weight, FTP (cycling threshold power), and max heart rate.",
    input_schema: {
      type: "object" as const,
      properties: {},
      required: [],
    },
  },
];

// ============================================================================
// Tool Implementations
// ============================================================================

interface PlanJson {
  meta: {
    event: string;
    eventDate: string;
    planStartDate: string;
    planEndDate: string;
    totalWeeks: number;
    [key: string]: unknown;
  };
  phases: Array<{
    name: string;
    startWeek: number;
    endWeek: number;
    focus: string;
    [key: string]: unknown;
  }>;
  weeks: Array<{
    weekNumber: number;
    startDate: string;
    endDate: string;
    phase: string;
    focus: string;
    isRecoveryWeek: boolean;
    days: Array<{
      date: string;
      dayOfWeek: string;
      workouts: Array<Record<string, unknown>>;
    }>;
    summary?: Record<string, unknown>;
    [key: string]: unknown;
  }>;
  [key: string]: unknown;
}

function parsePlan(chatId: number): PlanJson | null {
  const stored = getActivePlan(chatId);
  if (!stored) return null;
  try {
    return JSON.parse(stored.plan_json) as PlanJson;
  } catch {
    return null;
  }
}

function todayStr(): string {
  return new Date().toISOString().split("T")[0];
}

function executeTool(chatId: number, name: string, input: Record<string, unknown>): string {
  switch (name) {
    case "get_plan_overview":
      return toolGetPlanOverview(chatId);
    case "get_week_plan":
      return toolGetWeekPlan(chatId, input.week_number as number | undefined);
    case "get_recent_activities":
      return toolGetRecentActivities(
        input.days as number | undefined,
        input.sport_type as string | undefined
      );
    case "get_activity_detail":
      return toolGetActivityDetail(input.activity_id as number);
    case "update_workout":
      return toolUpdateWorkout(
        chatId,
        input.date as string,
        input.workouts as Array<Record<string, unknown>>,
        input.reason as string
      );
    case "get_athlete_profile":
      return toolGetAthleteProfile();
    default:
      return `Unknown tool: ${name}`;
  }
}

export function runTool(chatId: number, name: string, input: Record<string, unknown>): string {
  try {
    return executeTool(chatId, name, input);
  } catch (err) {
    return `Error: ${(err as Error).message}`;
  }
}

// -- Individual tools --

function toolGetPlanOverview(chatId: number): string {
  const plan = parsePlan(chatId);
  if (!plan)
    return "No training plan is currently loaded. The athlete can upload a plan JSON file.";

  const today = todayStr();
  const currentWeek = plan.weeks.find((w) => w.startDate <= today && w.endDate >= today);
  const currentPhase = currentWeek
    ? plan.phases.find(
        (p) => currentWeek.weekNumber >= p.startWeek && currentWeek.weekNumber <= p.endWeek
      )
    : null;

  return JSON.stringify({
    event: plan.meta.event,
    eventDate: plan.meta.eventDate,
    planStart: plan.meta.planStartDate,
    planEnd: plan.meta.planEndDate,
    totalWeeks: plan.meta.totalWeeks,
    currentWeekNumber: currentWeek?.weekNumber ?? null,
    currentPhase: currentPhase?.name ?? null,
    phaseFocus: currentPhase?.focus ?? null,
    weekFocus: currentWeek?.focus ?? null,
    isRecoveryWeek: currentWeek?.isRecoveryWeek ?? null,
    weeksUntilEvent: currentWeek ? plan.meta.totalWeeks - currentWeek.weekNumber : null,
  });
}

function toolGetWeekPlan(chatId: number, weekNumber?: number): string {
  const plan = parsePlan(chatId);
  if (!plan) return "No training plan loaded.";

  let week;
  if (weekNumber != null) {
    week = plan.weeks.find((w) => w.weekNumber === weekNumber);
  } else {
    const today = todayStr();
    week = plan.weeks.find((w) => w.startDate <= today && w.endDate >= today);
  }

  if (!week) return "Could not find the requested week in the plan.";

  return JSON.stringify({
    weekNumber: week.weekNumber,
    phase: week.phase,
    focus: week.focus,
    startDate: week.startDate,
    endDate: week.endDate,
    isRecoveryWeek: week.isRecoveryWeek,
    days: week.days,
    summary: week.summary,
  });
}

function toolGetRecentActivities(days?: number, sportType?: string): string {
  const lookback = Math.max(1, Math.floor(days ?? 7));

  let sql = `
    SELECT id, name, sport_type, date(start_date) as date,
      ROUND(distance / 1000.0, 2) as km,
      ROUND(moving_time / 60.0, 0) as minutes,
      ROUND(average_heartrate, 0) as avg_hr,
      ROUND(max_heartrate, 0) as max_hr,
      suffer_score as training_load,
      ROUND(average_watts, 0) as avg_watts,
      ROUND(average_cadence, 0) as cadence
    FROM activities
    WHERE start_date >= date('now', '-${lookback} days')
  `;

  if (sportType) {
    sql += ` AND sport_type = ${escapeString(sportType)}`;
  }

  sql += ` ORDER BY start_date DESC LIMIT 50`;

  const rows = queryJson(sql);
  if ((rows as unknown[]).length === 0) {
    return `No activities found in the last ${lookback} days.`;
  }
  return JSON.stringify(rows);
}

function toolGetActivityDetail(activityId: number): string {
  const id = Math.floor(activityId);
  const rows = queryJson<Record<string, unknown>>(
    `SELECT id, name, sport_type, start_date, elapsed_time, moving_time,
       distance, total_elevation_gain, average_speed, max_speed,
       average_heartrate, max_heartrate, average_watts, max_watts,
       weighted_average_watts, kilojoules, suffer_score, average_cadence,
       calories, description, workout_type
     FROM activities WHERE id = ${id}`
  );

  if (rows.length === 0) return `Activity ${id} not found.`;
  return JSON.stringify(rows[0]);
}

function toolUpdateWorkout(
  chatId: number,
  date: string,
  workouts: Array<Record<string, unknown>>,
  reason: string
): string {
  const stored = getActivePlan(chatId);
  if (!stored) return "No training plan loaded. Cannot update.";

  const plan: PlanJson = JSON.parse(stored.plan_json);

  for (const week of plan.weeks) {
    for (const day of week.days) {
      if (day.date === date) {
        day.workouts = workouts.map((w, i) => ({
          id: `updated-${date}-${i}`,
          sport: w.sport,
          type: w.type ?? "workout",
          name: w.name,
          description: w.description ?? "",
          durationMinutes: w.durationMinutes,
          humanReadable: w.humanReadable ?? "",
          completed: false,
        }));

        updatePlanJson(stored.id, JSON.stringify(plan));
        return `Updated workouts for ${date} (${day.dayOfWeek}): ${reason}`;
      }
    }
  }

  return `Date ${date} not found in the training plan.`;
}

function toolGetAthleteProfile(): string {
  const rows = queryJson<Record<string, unknown>>(
    `SELECT firstname, lastname, weight, ftp, max_heartrate FROM athlete ORDER BY updated_at DESC LIMIT 1`
  );

  if (rows.length === 0) {
    return "No athlete profile found. Sync Garmin or Strava data first.";
  }
  return JSON.stringify(rows[0]);
}
