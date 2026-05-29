export interface GarminActivity {
  activityId: number;
  activityName: string;
  activityType: {
    typeKey: string;
    typeId?: number;
  };
  startTimeLocal: string;
  startTimeGMT?: string;
  duration: number;
  movingDuration?: number;
  distance: number;
  averageHR?: number;
  maxHR?: number;
  averageSpeed?: number;
  maxSpeed?: number;
  calories?: number;
  elevationGain?: number;
  elevationLoss?: number;
  averageRunningCadenceInStepsPerMinute?: number;
  averageBikingCadenceInRevPerMinute?: number;
  averagePower?: number;
  maxPower?: number;
  normPower?: number;
  trainingEffect?: number;
  anaerobicTrainingEffect?: number;
  activityTrainingLoad?: number;
  aerobicTrainingEffectMessage?: string;
  vO2MaxValue?: number;
  description?: string;
  laps?: GarminLap[];
}

export interface GarminLap {
  startTimeGMT?: string;
  distance: number;
  duration: number;
  movingDuration?: number;
  averageHR?: number;
  maxHR?: number;
  averageSpeed?: number;
  maxSpeed?: number;
  averagePower?: number;
  calories?: number;
  elevationGain?: number;
  lapIndex?: number;
  messageIndex?: number;
}

export interface GarminImportResult {
  imported: number;
  skipped: number;
  errors: string[];
}
