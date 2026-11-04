export interface CompletionStep {
  key: string;
  title: string;
  reward: number;
  wasCompleted: boolean;
  completed: boolean;
}

export interface ActivityCompletion {
  moduleTitle: string;
  stageTitle: string;
  character: string;
  stepKey: string;
  steps: CompletionStep[];
  awardedRp: number;
  moduleBonusRp: number;
  nextHref: string;
  journeyHref: string;
}
