export interface Metric {
  name: string;
  value: number;
  critical?: boolean;
}

export interface Diagnosis {
  classificationCode: string;
  classificationLabel: string;
  headline: string;
  metrics: Metric[];
  logs: string[];
  toxicTrait: string;
}

export type AppStatus = "idle" | "uploading" | "scanning" | "complete" | "error";
