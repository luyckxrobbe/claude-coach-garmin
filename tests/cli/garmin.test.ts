import { describe, it, expect } from "vitest";
import { garminToStravaActivity, convertGarminActivities } from "../../src/garmin/import.js";
import type { GarminActivity } from "../../src/garmin/types.js";

describe("Garmin Import", () => {
  describe("garminToStravaActivity", () => {
    it("should convert a basic running activity", () => {
      const garmin: GarminActivity = {
        activityId: 123456,
        activityName: "Morning Run",
        activityType: { typeKey: "running", typeId: 1 },
        startTimeLocal: "2024-01-15 07:30:00",
        startTimeGMT: "2024-01-15 12:30:00",
        duration: 3600,
        movingDuration: 3500,
        distance: 10000,
        averageHR: 145,
        maxHR: 175,
        averageSpeed: 2.86,
        maxSpeed: 4.5,
        calories: 450,
        elevationGain: 150,
      };

      const result = garminToStravaActivity(garmin);

      expect(result.id).toBe(123456);
      expect(result.name).toBe("Morning Run");
      expect(result.sport_type).toBe("Run");
      expect(result.start_date).toBe("2024-01-15T12:30:00Z");
      expect(result.elapsed_time).toBe(3600);
      expect(result.moving_time).toBe(3500);
      expect(result.distance).toBe(10000);
      expect(result.total_elevation_gain).toBe(150);
      expect(result.average_heartrate).toBe(145);
      expect(result.max_heartrate).toBe(175);
      expect(result.average_speed).toBe(2.86);
      expect(result.max_speed).toBe(4.5);
      expect(result.calories).toBe(450);
    });

    it("should convert a cycling activity with power", () => {
      const garmin: GarminActivity = {
        activityId: 789,
        activityName: "Threshold Intervals",
        activityType: { typeKey: "cycling" },
        startTimeLocal: "2024-02-10 06:00:00",
        duration: 5400,
        distance: 45000,
        averageHR: 155,
        maxHR: 180,
        averagePower: 220,
        maxPower: 380,
        normPower: 245,
        averageBikingCadenceInRevPerMinute: 88,
        activityTrainingLoad: 95.7,
      };

      const result = garminToStravaActivity(garmin);

      expect(result.sport_type).toBe("Ride");
      expect(result.average_watts).toBe(220);
      expect(result.max_watts).toBe(380);
      expect(result.weighted_average_watts).toBe(245);
      expect(result.average_cadence).toBe(88);
      expect(result.suffer_score).toBe(96);
    });

    it("should convert a swim activity", () => {
      const garmin: GarminActivity = {
        activityId: 456,
        activityName: "Pool Swim",
        activityType: { typeKey: "lap_swimming" },
        startTimeLocal: "2024-03-01 12:00:00",
        duration: 2700,
        distance: 2500,
      };

      const result = garminToStravaActivity(garmin);

      expect(result.sport_type).toBe("Swim");
      expect(result.distance).toBe(2500);
      expect(result.moving_time).toBe(2700);
    });

    it("should map unknown sport types to Workout", () => {
      const garmin: GarminActivity = {
        activityId: 999,
        activityName: "Paddleboarding",
        activityType: { typeKey: "stand_up_paddleboarding" },
        startTimeLocal: "2024-04-01 10:00:00",
        duration: 3600,
        distance: 5000,
      };

      const result = garminToStravaActivity(garmin);
      expect(result.sport_type).toBe("Workout");
    });

    it("should use startTimeLocal when startTimeGMT is missing", () => {
      const garmin: GarminActivity = {
        activityId: 111,
        activityName: "Run",
        activityType: { typeKey: "running" },
        startTimeLocal: "2024-05-01 08:00:00",
        duration: 1800,
        distance: 5000,
      };

      const result = garminToStravaActivity(garmin);
      expect(result.start_date).toBe("2024-05-01T08:00:00Z");
    });

    it("should use duration when movingDuration is missing", () => {
      const garmin: GarminActivity = {
        activityId: 222,
        activityName: "Walk",
        activityType: { typeKey: "walking" },
        startTimeLocal: "2024-05-01 08:00:00",
        duration: 3600,
        distance: 5000,
      };

      const result = garminToStravaActivity(garmin);
      expect(result.moving_time).toBe(3600);
    });

    it("should handle running cadence", () => {
      const garmin: GarminActivity = {
        activityId: 333,
        activityName: "Run",
        activityType: { typeKey: "running" },
        startTimeLocal: "2024-05-01 08:00:00",
        duration: 1800,
        distance: 5000,
        averageRunningCadenceInStepsPerMinute: 170,
      };

      const result = garminToStravaActivity(garmin);
      expect(result.average_cadence).toBe(170);
    });

    it("should map trail running correctly", () => {
      const garmin: GarminActivity = {
        activityId: 444,
        activityName: "Trail Run",
        activityType: { typeKey: "trail_running" },
        startTimeLocal: "2024-05-01 08:00:00",
        duration: 5400,
        distance: 12000,
        elevationGain: 400,
      };

      const result = garminToStravaActivity(garmin);
      expect(result.sport_type).toBe("Trail Run");
    });

    it("should map indoor cycling correctly", () => {
      const garmin: GarminActivity = {
        activityId: 555,
        activityName: "Zwift Ride",
        activityType: { typeKey: "indoor_cycling" },
        startTimeLocal: "2024-05-01 08:00:00",
        duration: 3600,
        distance: 30000,
      };

      const result = garminToStravaActivity(garmin);
      expect(result.sport_type).toBe("VirtualRide");
    });
  });

  describe("convertGarminActivities", () => {
    it("should convert multiple activities", () => {
      const activities: GarminActivity[] = [
        {
          activityId: 1,
          activityName: "Run 1",
          activityType: { typeKey: "running" },
          startTimeLocal: "2024-01-01 08:00:00",
          duration: 1800,
          distance: 5000,
        },
        {
          activityId: 2,
          activityName: "Ride 1",
          activityType: { typeKey: "cycling" },
          startTimeLocal: "2024-01-02 09:00:00",
          duration: 3600,
          distance: 30000,
        },
      ];

      const { activities: converted, errors } = convertGarminActivities(activities);

      expect(converted).toHaveLength(2);
      expect(errors).toHaveLength(0);
      expect(converted[0].sport_type).toBe("Run");
      expect(converted[1].sport_type).toBe("Ride");
    });

    it("should return empty arrays for empty input", () => {
      const { activities, errors } = convertGarminActivities([]);
      expect(activities).toHaveLength(0);
      expect(errors).toHaveLength(0);
    });
  });
});
