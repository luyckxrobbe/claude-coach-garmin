import { describe, it, expect } from "vitest";
import { TOOL_DEFINITIONS } from "../../src/bot/tools.js";

describe("Bot Tools", () => {
  describe("TOOL_DEFINITIONS", () => {
    it("should define all expected tools", () => {
      const names = TOOL_DEFINITIONS.map((t) => t.name);
      expect(names).toContain("get_plan_overview");
      expect(names).toContain("get_week_plan");
      expect(names).toContain("get_recent_activities");
      expect(names).toContain("get_activity_detail");
      expect(names).toContain("update_workout");
      expect(names).toContain("get_athlete_profile");
      expect(names).toHaveLength(6);
    });

    it("should have valid input_schema for each tool", () => {
      for (const tool of TOOL_DEFINITIONS) {
        expect(tool.input_schema).toBeDefined();
        expect(tool.input_schema.type).toBe("object");
        expect(tool.description).toBeTruthy();
      }
    });

    it("should require activity_id for get_activity_detail", () => {
      const tool = TOOL_DEFINITIONS.find((t) => t.name === "get_activity_detail");
      expect(tool?.input_schema.required).toContain("activity_id");
    });

    it("should require date, workouts, and reason for update_workout", () => {
      const tool = TOOL_DEFINITIONS.find((t) => t.name === "update_workout");
      const required = tool?.input_schema.required as string[];
      expect(required).toContain("date");
      expect(required).toContain("workouts");
      expect(required).toContain("reason");
    });

    it("should not require parameters for get_plan_overview", () => {
      const tool = TOOL_DEFINITIONS.find((t) => t.name === "get_plan_overview");
      const required = tool?.input_schema.required as string[];
      expect(required).toHaveLength(0);
    });

    it("should have optional days and sport_type for get_recent_activities", () => {
      const tool = TOOL_DEFINITIONS.find((t) => t.name === "get_recent_activities");
      const required = tool?.input_schema.required as string[];
      expect(required).toHaveLength(0);

      const props = tool?.input_schema.properties as Record<string, unknown>;
      expect(props).toHaveProperty("days");
      expect(props).toHaveProperty("sport_type");
    });
  });
});
