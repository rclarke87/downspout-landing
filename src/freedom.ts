/**
 * The demo's numbers, with no DOM in sight so they can be tested. A "run" is one plan pushed through the real engine for ten years.
 * The headline is the month the freedom fund first covers a year of essentials. Everything the page says about flow comes from here.
 */
import * as M from "../vendor/model.ts";
import { planFromAnswers, type Style } from "../vendor/templates.ts";

export const CARD = { name: "Credit card", balance: 3000, apr: 20, minPayment: 90 };
export const BONUS_MONTH = 3, REPAIR_MONTH = 6, BONUS = 3000, REPAIR = 2000;
/** The finish line the headline counts to: a year of essentials covered by the freedom fund alone. */
export const FREEDOM_MONTHS = 12;
/** How far the headline looks ahead. The month slider only goes to SCRUB_MAX. */
export const LOOKAHEAD = M.HORIZON;
export const SCRUB_MAX = 60;
export const LEVER = 200;
/** The other way to pay the card: a fixed amount every month, no payoff pot. */
export const MONTHLY_PAYMENT = 500;

/** The current account starts a third full, so the first month visibly pours into it instead of opening on a finished bucket. */
export const startingCash = (pay: number): number => Math.round(pay / 3 / 50) * 50;

export type DebtMode = "pot" | "monthly";
export interface Inputs { cur: string; pay: number; needs: number; spend: number; style: Style; card: boolean; debtMode: DebtMode; bonus: boolean; repair: boolean }
export interface Run { model: M.Model; sim: M.Sim; flow: number; hit: number | null }

/** First month index (0 = this month) where the freedom fund alone covers FREEDOM_MONTHS of essentials, or null within the lookahead. */
export function freedomHit(model: M.Model, sim: M.Sim): number | null {
  for (let j = 0; j < sim.st.length; j++) {
    const st = sim.st[j]!;
    const ess = M.essentials(model, st);
    if (ess > 0 && (st.bal["freedom"] ?? 0) >= FREEDOM_MONTHS * ess - 0.5) return j;
  }
  return null;
}

export function makeRun(i: Inputs, base: string): Run {
  M.setCurrency(i.cur);
  const monthly = i.card && i.debtMode === "monthly";
  const plan = planFromAnswers({
    currency: i.cur, pay: i.pay, needs: i.needs, spend: i.spend, payday: 0, style: i.style,
    current: startingCash(i.pay), savings: 1000, investments: 2000, debts: i.card ? [{ ...CARD, minPayment: monthly ? MONTHLY_PAYMENT : CARD.minPayment }] : [],
  });
  // Paying a fixed amount each month means no payoff pot: the payment simply leaves before free cash is counted.
  if (monthly) plan.buckets = plan.buckets.filter((b) => !b.debtId);
  if (i.bonus) plan.events.push({ id: "bonus", month: M.keyOf(M.idx(base) + BONUS_MONTH), kind: "income", bucketId: null, amount: BONUS, label: "bonus" });
  if (i.repair) plan.events.push({ id: "repair", month: M.keyOf(M.idx(base) + REPAIR_MONTH), kind: "expense", bucketId: "emergency", amount: REPAIR, label: "repair" });
  const model = M.buildModel(plan);
  const flow = M.planSpare(model);
  const sim = M.runSim(model, M.startState(model), flow, base, LOOKAHEAD);
  return { model, sim, flow, hit: freedomHit(model, sim) };
}

export type LeverId = "spend" | "needs" | "pay";
export interface Lever { id: LeverId; label: string; amount: number; apply: Inputs; hit: number | null; sooner: number | null }

/** What the same LEVER of money does when pulled from each side. `sooner` is months earlier than now, or null when either side never gets there. */
export function levers(i: Inputs, base: string, now: Run): Lever[] {
  const cut = (v: number): number => Math.min(LEVER, v);
  const spendCut = cut(i.spend), needsCut = cut(Math.max(0, i.needs - 500));
  const defs: [LeverId, string, number, Inputs][] = [
    ["spend", "Spend less", spendCut, { ...i, spend: i.spend - spendCut }],
    ["needs", "Cut essentials", needsCut, { ...i, needs: i.needs - needsCut }],
    ["pay", "Earn more", LEVER, { ...i, pay: i.pay + LEVER }],
  ];
  return defs.filter(([, , amount]) => amount > 0).map(([id, label, amount, apply]) => {
    const hit = makeRun(apply, base).hit;
    return { id, label, amount, apply, hit, sooner: hit !== null && now.hit !== null ? now.hit - hit : null };
  });
}

/** "3 years 9 months", "11 months", "now". */
export function span(months: number): string {
  if (months <= 0) return "now";
  const y = Math.floor(months / 12), m = months % 12;
  const ys = y ? `${y} year${y > 1 ? "s" : ""}` : "";
  const ms = m ? `${m} month${m > 1 ? "s" : ""}` : "";
  return [ys, ms].filter(Boolean).join(" ");
}
