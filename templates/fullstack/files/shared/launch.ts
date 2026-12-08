export type CheckStatus = "ready" | "watch";

export interface StatusCheck {
  id: string;
  label: string;
  status: CheckStatus;
  value: string;
  detail: string;
}

export interface LaunchStatus {
  generatedAt: string;
  visits: number;
  nextStep: string;
  checks: Array<StatusCheck>;
}

export interface PreloadingStep {
  title: string;
  detail: string;
}

export interface PreloadingGuide {
  kicker: string;
  title: string;
  summary: string;
  steps: Array<PreloadingStep>;
}
