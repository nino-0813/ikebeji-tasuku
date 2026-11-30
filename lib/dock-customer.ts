export const dockCustomerStages = {
  lead: { label: "見込み", tone: "blue", order: 1 },
  negotiation: { label: "商談中", tone: "violet", order: 0 },
  active: { label: "取引中", tone: "mint", order: 2 },
} as const;

export type DockCustomerStage = keyof typeof dockCustomerStages;

export function isDockCustomerStage(stage: unknown): stage is DockCustomerStage {
  return typeof stage === "string" && Object.hasOwn(dockCustomerStages, stage);
}

export function dockCustomerStage(stage: string) {
  return isDockCustomerStage(stage)
    ? dockCustomerStages[stage]
    : { label: "状況未設定", tone: "neutral", order: 3 };
}
