import { describe, expect, test } from "bun:test";
import { readFileSync } from "node:fs";
import * as M from "../vendor/model.ts";
import { planFromAnswers } from "../vendor/templates.ts";

const html = readFileSync("src/index.html", "utf8");

describe("the demo runs the real engine", () => {
  const plan = planFromAnswers({ currency: "£", pay: 3000, needs: 1500, spend: 500, payday: 0, style: "balanced", current: 3090, savings: 1000, investments: 2000, debts: [{ name: "Credit card", balance: 3000, apr: 20, minPayment: 90 }] });
  const m = M.buildModel(plan);
  test("free cash is pay minus costs, spending and the card minimum", () => { expect(M.planSpare(m)).toBe(910); });
  test("the 20% APR card is paid before the emergency fund fills", () => {
    expect(m.buckets.map((b) => b.id)).toEqual(["float", "pot-debt1", "emergency", "goals", "freedom"]);
    const sim = M.runSim(m, M.startState(m), M.planSpare(m), "2027-01", 60);
    const cleared = sim.st.findIndex((s) => (s.debt["debt1"] ?? 1) <= M.EPS);
    expect(cleared).toBeGreaterThan(2);
    expect(cleared).toBeLessThan(8);
  });
  test("a lower cost of living moves the freedom fund's cover up, not just the surplus", () => {
    const cheap = M.buildModel(planFromAnswers({ currency: "£", pay: 3000, needs: 1000, spend: 500, payday: 0, style: "balanced", current: 3000, savings: 1000, investments: 2000, debts: [] }));
    const dear = M.buildModel(planFromAnswers({ currency: "£", pay: 3000, needs: 1800, spend: 500, payday: 0, style: "balanced", current: 3000, savings: 1000, investments: 2000, debts: [] }));
    const at = (mm: M.Model) => { const s = M.runSim(mm, M.startState(mm), M.planSpare(mm), "2027-01", 36).st[36]!; return (s.bal["freedom"] ?? 0) / M.essentials(mm, s); };
    expect(at(cheap)).toBeGreaterThan(at(dear) * 2);
  });
});

describe("the page", () => {
  test("makes it plain this is not a budgeting app", () => { expect(html).toMatch(/not a budgeting app/i); });
  test("makes no third-party requests (only links the visitor clicks)", () => {
    const loads = [...html.matchAll(/<(?:script|link|img|iframe)[^>]+(?:src|href)="(https?:[^"]+)"[^>]*>/g)].filter((x) => !/rel="canonical"/.test(x[0])).map((x) => x[1]);
    expect(loads).toEqual([]);
  });
  test("links the two books and the project", () => {
    for (const s of ["yourmoneyoryourlife.com", "earlyretirementextreme.com", "github.com/rclarke87/downspout", "ko-fi.com/spinstatedev"]) expect(html).toContain(s);
  });
  test("does not recommend a book the author has not read", () => { expect(html).not.toMatch(/jlcollins|simple path to wealth/i); });
  test("has no inline script (the CSP forbids it)", () => { expect(html).not.toMatch(/<script(?![^>]*\bsrc=)[^>]*>/); });
  test("avoids the vague words it was rewritten to remove", () => { expect(html).not.toMatch(/praxis|post-consumer|saving flow aid|stocks and flows/i); });
});
