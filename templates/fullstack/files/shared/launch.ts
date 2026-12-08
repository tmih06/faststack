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
  checks: StatusCheck[];
}

export interface PreloadingStep {
  title: string;
  detail: string;
}

export interface PreloadingGuide {
  kicker: string;
  title: string;
  summary: string;
  steps: PreloadingStep[];
}
