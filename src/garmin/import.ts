import type { GarminActivity, GarminImportResult } from "./types.js";
import type { StravaActivity } from "../strava/types.js";

const GARMIN_TO_STRAVA_SPORT: Record<string, string> = {
  running: "Run",
  trail_running: "Trail Run",
  treadmill_running: "Run",
  cycling: "Ride",
  mountain_biking: "MountainBikeRide",
  indoor_cycling: "VirtualRide",
  virtual_ride: "VirtualRide",
  swimming: "Swim",
  lap_swimming: "Swim",
  open_water_swimming: "Swim",
  walking: "Walk",
  hiking: "Hike",
  strength_training: "WeightTraining",
  yoga: "Yoga",
  elliptical: "Elliptical",
  rowing: "Rowing",
  indoor_rowing: "Rowing",
  other: "Workout",
};

function mapSportType(garminType: string): string {
  const key = garminType.toLowerCase().replace(/\s+/g, "_");
  return GARMIN_TO_STRAVA_SPORT[key] ?? "Workout";
}

function garminLocalToISO(localTime: string): string {
  // Garmin uses "2024-01-15 07:30:00" format
  return localTime.replace(" ", "T") + "Z";
}

export function garminToStravaActivity(garmin: GarminActivity): StravaActivity {
  const cadence =
    garmin.averageRunningCadenceInStepsPerMinute ?? garmin.averageBikingCadenceInRevPerMinute;

  return {
    id: garmin.activityId,
    name: garmin.activityName,
    sport_type: mapSportType(garmin.activityType.typeKey),
    start_date: garmin.startTimeGMT
      ? garminLocalToISO(garmin.startTimeGMT)
      : garminLocalToISO(garmin.startTimeLocal),
    elapsed_time: Math.round(garmin.duration),
    moving_time: Math.round(garmin.movingDuration ?? garmin.duration),
    distance: garmin.distance,
    total_elevation_gain: garmin.elevationGain ?? 0,
    average_speed: garmin.averageSpeed ?? 0,
    max_speed: garmin.maxSpeed ?? 0,
    average_heartrate: garmin.averageHR,
    max_heartrate: garmin.maxHR,
    average_watts: garmin.averagePower,
    max_watts: garmin.maxPower,
    weighted_average_watts: garmin.normPower,
    calories: garmin.calories,
    average_cadence: cadence,
    suffer_score: garmin.activityTrainingLoad ? Math.round(garmin.activityTrainingLoad) : undefined,
  };
}

export function convertGarminActivities(garminActivities: GarminActivity[]): {
  activities: StravaActivity[];
  errors: string[];
} {
  const activities: StravaActivity[] = [];
  const errors: string[] = [];

  for (const garmin of garminActivities) {
    try {
      activities.push(garminToStravaActivity(garmin));
    } catch (err) {
      errors.push(`Failed to convert activity ${garmin.activityId}: ${(err as Error).message}`);
    }
  }

  return { activities, errors };
}
