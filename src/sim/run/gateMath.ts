export type GateValue =
  /** `amount` may be negative: a subtract gate is an add gate below zero. */
  | { readonly op: 'add'; readonly amount: number }
  | { readonly op: 'times'; readonly factor: number }
  | { readonly op: 'divide'; readonly by: number };

/** Squad size after the gate, before the cap. Divide rounds up, so it never takes the last soldier. */
export function applyGate(value: GateValue, squad: number): number {
  switch (value.op) {
    case 'add':
      return Math.max(0, squad + value.amount);
    case 'times':
      return squad * value.factor;
    case 'divide':
      return Math.ceil(squad / value.by);
  }
}

export function isGoodGate(value: GateValue): boolean {
  return value.op === 'times' || (value.op === 'add' && value.amount > 0);
}

/** A whole number: the text painted on a gate. */
export function gateLabel(value: GateValue): string {
  switch (value.op) {
    case 'add':
      return value.amount < 0 ? `-${-value.amount}` : `+${value.amount}`;
    case 'times':
      return `x${value.factor}`;
    case 'divide':
      return `÷${value.by}`;
  }
}
