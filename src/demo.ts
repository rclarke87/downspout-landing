/**
 * The landing-page demo. It runs the REAL engine (vendor/model.ts, synced from the app repo) on a plan built by the same
 * starting-style code the app uses, so every number on screen is one the product would produce.
 * The story it tells: your flow (what is left each month) is the lever, and every pound of it moves your freedom date.
 */
import "./hero.ts";
import "./appview.ts";
import { setSymbol, symbol, type Sym } from "./currency.ts";
import * as M from "../vendor/model.ts";
import { STYLES, type Style } from "../vendor/templates.ts";
import { BONUS, BONUS_MONTH, CARD, FREEDOM_MONTHS, MONTHLY_PAYMENT, REPAIR, REPAIR_MONTH, SCRUB_MAX, levers, makeRun, span, type Inputs, type Lever, type Run } from "./freedom.ts";

const $ = <T extends HTMLElement = HTMLElement>(id: string): T => document.getElementById(id) as T;
const esc = (s: unknown): string => String(s).replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c] as string));

const BASE = M.monthKey(new Date());
const DEFAULTS = { pay: 3000, needs: 1500, spend: 500 };
const S = { ...DEFAULTS, style: "balanced" as Style, card: true, debtMode: "pot" as "pot" | "monthly", bonus: false, repair: false, cur: symbol() as string, k: 1 };
const TICK_MS = 500; // one month per tick: slow enough to watch a tank fill
let run: Run, lev: Lever[] = [], timer: number | null = null, sayTimer: number | undefined;

const inputs = (): Inputs => ({ cur: S.cur, pay: S.pay, needs: S.needs, spend: S.spend, style: S.style, card: S.card, debtMode: S.debtMode, bonus: S.bonus, repair: S.repair });
const money = (n: number): string => (n < -0.5 ? "−" : "") + S.cur + Math.abs(Math.round(n)).toLocaleString("en-GB");
const mlabel = (k: number): string => M.lblS(M.keyOf(M.idx(BASE) + k));

/** Set text, and when the number changed because of something the visitor did, give it a short highlight so cause and effect show. */
const prev = new Map<string, string>();
function put(id: string, text: string, flash = true): void {
  const el = $(id), old = prev.get(id);
  el.textContent = text;
  prev.set(id, text);
  if (flash && old !== undefined && old !== text && timer === null && !matchMedia("(prefers-reduced-motion: reduce)").matches) {
    el.classList.remove("bump"); void el.offsetWidth; el.classList.add("bump");
  }
}

function build(): void {
  run = makeRun(inputs(), BASE);
  lev = levers(inputs(), BASE, run);
}

function renderScore(): void {
  const { flow, hit } = run;
  put("flowV", money(flow));
  $("flowS").textContent = flow > 0 ? `a month goes to work: ${Math.round((flow / S.pay) * 100)}% of take-home` : "Nothing is left to send anywhere";
  if (flow <= 0) { put("dateV", "Never"); $("dateS").textContent = "No flow, no freedom fund."; }
  else if (hit === null) { put("dateV", "Not yet"); $("dateS").textContent = "Not within ten years at this flow."; }
  else { put("dateV", mlabel(hit)); $("dateS").textContent = hit === 0 ? "You are already there." : `${span(hit)} from now`; }
}

function renderLevers(): void {
  const rank = (l: Lever): number => (l.sooner !== null ? l.sooner : l.hit !== null && run.hit === null ? 1000 - l.hit : -1);
  const top = Math.max(0, ...lev.map(rank));
  const winner = top > 0 ? lev.find((l) => rank(l) === top)?.id : undefined;
  $("levers").innerHTML = lev.map((l) => {
    const when = l.sooner !== null ? (l.sooner > 0 ? `${span(l.sooner)} sooner` : "No change") : l.hit !== null ? `Reached in ${span(l.hit)}` : "Still out of reach";
    const sign = l.id === "pay" ? "+" : "−";
    return `<button type="button" class="lev${l.id === winner ? " best" : ""}" data-lev="${l.id}" aria-label="${esc(`${l.label} by ${money(l.amount)} a month: ${when}. Apply to the sliders.`)}">
      <span class="lh">${esc(l.label)}${l.id === winner ? "<em>Biggest move</em>" : ""}</span>
      <span class="la">${sign}${money(l.amount)} a month</span>
      <b class="lw">${esc(when)}</b>
      <span class="ls">${l.hit !== null ? `freedom date ${esc(mlabel(l.hit))}` : "&nbsp;"}</span></button>`;
  }).join("");
}

function render(): void {
  const { model, sim } = run;
  const k = S.k, st = sim.st[k]!, al = sim.al[k];
  const free = al ? (al.info[model.buckets[0]!.id]?.pool ?? 0) : 0;
  $("monthV").textContent = mlabel(k);
  $("monthN").textContent = `month ${k} of ${SCRUB_MAX}`;
  renderScore(); renderLevers();

  const cardOwed = S.card && S.debtMode === "monthly" ? (st.debt[model.debts[0]?.id ?? ""] ?? 0) : 0;
  const events = (cardOwed > 0.5 ? [`${money(MONTHLY_PAYMENT)} a month goes to the card before anything else.`] : []).concat(S.bonus && k === BONUS_MONTH ? [`A ${money(BONUS)} bonus lands this month.`] : []).concat(S.repair && k === REPAIR_MONTH ? [`A ${money(REPAIR)} repair is paid from the emergency fund first.`] : []);
  const tiers = [...new Set(model.buckets.map((b) => b.tier))];
  const stages = tiers.map((t, ti) => {
    const group = model.buckets.filter((b) => b.tier === t);
    const pool = al ? (al.info[group[0]!.id]?.pool ?? 0) : 0;
    const link = ti === 0 ? "" : `<div class="link${pool > 0.5 ? " on" : ""}" aria-hidden="true"><span class="arrow"></span><span class="amt">${pool > 0.5 ? money(pool) : ""}</span></div>`;
    return `${link}<div class="stage${group.length > 1 ? " multi" : ""}"><span class="tiern">Priority ${ti + 1}${group.length > 1 ? " · these fill together" : ""}</span><div class="tks">${group.map((b) => tank(b, st, al, group.length > 1 ? share(b, group) : "")).join("")}</div></div>`;
  }).join("");
  const leftover = al?.unallocated ?? 0;
  $("flow").innerHTML = `<div class="tapline"><div class="tap"><b>${money(free)}</b><span>flows in this month</span></div>${events.length ? `<p class="tap-note">${events.map(esc).join(" ")}</p>` : ""}</div>
    <div class="stages">${stages}</div>
    ${leftover > 0.5 ? `<p class="endnote leak">${money(leftover)} has nowhere to go.</p>` : `<p class="endnote">All of it found a home.</p>`}`;

  const ess = M.essentials(model, st), freedom = st.bal["freedom"] ?? 0;
  const owed = model.debts.reduce((s, d) => s + (st.debt[d.id] ?? 0), 0);
  put("s1v", money(free), false);
  $("s1s").textContent = Math.abs(free - run.flow) < 0.5 ? "the same as month 1" : free > run.flow ? `up ${money(free - run.flow)} on month 1` : `${money(run.flow - free)} less than month 1`;
  put("s2v", money(M.netWorth(model, st)), false); $("s2s").textContent = `at ${mlabel(k)}`;
  put("s3v", money(freedom), false); $("s3s").textContent = ess > 0 ? `${(freedom / ess).toFixed(1)} of ${FREEDOM_MONTHS} months of essentials` : "";
  put("s4v", owed > 0.5 ? money(owed) : "None", false); $("s4s").textContent = owed > 0.5 ? `${model.debts.map((d) => d.name).join(", ")} at ${CARD.apr}%` : "cleared or never had any";

  const ms = M.milestonesFor(model, sim.st[0]!).filter((m) => !m.id.startsWith("full:pot-") && m.id !== "recv:freedom").map((m) => ({ title: m.title, j: M.firstHit(model, m, sim), fin: false })).filter((x) => x.j >= 0 && x.j <= SCRUB_MAX);
  if (run.hit !== null && run.hit <= SCRUB_MAX) ms.push({ title: `Freedom fund covers ${FREEDOM_MONTHS} months of essentials`, j: run.hit, fin: true });
  ms.sort((a, b) => a.j - b.j);
  $("log").innerHTML = ms.length ? ms.slice(0, 7).map(({ title, j, fin }) => `<li class="${j <= k ? "done" : ""}${fin ? " fin" : ""}"><span class="m">${esc(mlabel(j))}</span><span class="t">${esc(title)}</span></li>`).join("") : "<li><span class=\"t\">Nothing fills within five years at this flow.</span></li>";
  ($("scrub") as HTMLInputElement).value = String(k);
}

/** One bucket as a tank: the water level is how full it is, a stream falls in while it is receiving. */
function tank(b: M.Bucket, st: M.State, al: M.Alloc | null | undefined, shareLabel = ""): string {
  const to = al?.to[b.id] ?? 0, bal = st.bal[b.id] ?? 0, tgt = M.targetOf(run.model, st, b);
  const debt = b.debtId ? run.model.debts.find((d) => d.id === b.debtId) : undefined;
  const owed = debt ? (st.debt[debt.id] ?? 0) : 0;
  const paidOff = !!debt && owed <= M.EPS;
  const isFreedom = b.id === "freedom" && tgt === null;
  const ess = M.essentials(run.model, st);
  const full = tgt !== null && M.roomOf(run.model, st, b) <= M.EPS;
  // The freedom fund has no limit, so its tank is scaled to where it ends up after five years, with the one-year line drawn inside it.
  const yearCash = FREEDOM_MONTHS * ess;
  const scale = isFreedom ? Math.max(yearCash, run.sim.st[SCRUB_MAX]?.bal["freedom"] ?? 0) : tgt;
  const pct = paidOff ? 100 : scale ? Math.max(0, Math.min(100, (bal / scale) * 100)) : 0;
  const yearLine = isFreedom && scale ? Math.min(100, (yearCash / scale) * 100) : 0;
  const recv = to > 0.5;
  const pill = paidOff ? ["Paid off", "full"] : full ? ["Full", "full"] : recv ? [isFreedom ? "Taking the rest" : "Filling", "fill"] : ["Waiting", "wait"];
  const value = paidOff ? "Paid off" : money(bal);
  const sub = debt ? (paidOff ? "Debt cleared" : `saved of ${money(owed)} owed`)
    : isFreedom ? `${(ess > 0 ? bal / ess : 0).toFixed(1)} of ${FREEDOM_MONTHS} months of essentials`
    : tgt !== null ? `of ${money(tgt)}` : "takes whatever is left";
  const reached = isFreedom && bal >= yearCash - 0.5;
  const cls = [reached ? "reached" : "", paidOff ? "paid" : full ? "full" : "", recv ? "recv" : !full && !paidOff ? "idle" : "", pct < 0.5 ? "empty" : ""].filter(Boolean).join(" ");
  return `<div class="tk ${cls}" style="--c:var(--c${b.color});--lvl:${pct.toFixed(1)}%">
    <div class="tkh"><b>${esc(b.name)}</b><span class="pill ${pill[1]}">${pill[0]}</span></div>
    <div class="vessel" role="img" aria-label="${esc(b.name)}: ${Math.round(pct)}% full"><div class="water"></div>${recv ? '<div class="stream"></div>' : ""}${yearLine > 0 && yearLine < 99 ? `<div class="yearline" style="--yl:${yearLine.toFixed(1)}%;bottom:${yearLine.toFixed(1)}%"><span>1 year</span></div>` : ""}</div>
    <div class="tkv">${value}</div><small>${esc(sub)}</small><div class="took">${recv ? "+" + money(to) : ""}</div>${shareLabel ? `<span class="share">${shareLabel}</span>` : ""}</div>`;
}

function say(): void {
  window.clearTimeout(sayTimer);
  sayTimer = window.setTimeout(() => {
    const { flow, hit } = run;
    $("say").textContent = flow <= 0 ? "Nothing is left over at these numbers, so no freedom fund builds."
      : `Your flow is ${money(flow)} a month. ` + (hit === null ? `The freedom fund does not cover ${FREEDOM_MONTHS} months of essentials within ten years.` : `The freedom fund covers ${FREEDOM_MONTHS} months of essentials by ${mlabel(hit)}, ${span(hit)} from now.`);
  }, 600);
}

/** "25% share": the slice of what reaches a priority that this bucket is set to take, from the buckets' weights. */
const share = (b: M.Bucket, group: M.Bucket[]): string => Math.round((b.weight / group.reduce((s, x) => s + x.weight, 0)) * 100) + "% share";

function stopPlay(): void { if (timer !== null) { clearInterval(timer); timer = null; } $("play").textContent = "Play five years"; $("demoBox").classList.remove("playing"); }

/** Bring the buckets into view so the animation is what the visitor is looking at. Does nothing if they are already on screen. */
function showBuckets(): void {
  const r = $("flow").getBoundingClientRect(), top = 112;
  if (r.top >= top - 4 && r.bottom <= window.innerHeight) return;
  $("flow").scrollIntoView({ behavior: matchMedia("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth", block: "start" });
}

function sync(): void {
  S.pay = Number(($("pay") as HTMLInputElement).value); S.needs = Number(($("needs") as HTMLInputElement).value); S.spend = Number(($("spend") as HTMLInputElement).value);
  $("payV").textContent = money(S.pay); $("needsV").textContent = money(S.needs); $("spendV").textContent = money(S.spend);
  $("monthlyT").textContent = `Pay ${money(MONTHLY_PAYMENT)} a month`;
  document.querySelectorAll<HTMLInputElement>('input[name="debt"]').forEach((r) => (r.disabled = !S.card));
  $("cardT").textContent = `I owe ${money(CARD.balance)} on a credit card at ${CARD.apr}% APR`;
  $("bonusT").textContent = `A ${money(BONUS)} bonus arrives in month ${BONUS_MONTH}`;
  $("repairT").textContent = `A ${money(REPAIR)} repair bill in month ${REPAIR_MONTH}`;
  build();
  $("warn").hidden = run.flow > 0;
  render(); say();
}

function play(): void {
  if (timer !== null) { stopPlay(); return; }
  if (S.k >= SCRUB_MAX) S.k = 1;
  $("play").textContent = "Pause";
  $("demoBox").classList.add("playing");
  showBuckets();
  timer = window.setInterval(() => { if (S.k >= SCRUB_MAX) { stopPlay(); return; } S.k++; render(); }, TICK_MS);
}

const setSliders = (pay: number, needs: number, spend: number): void => { ($("pay") as HTMLInputElement).value = String(pay); ($("needs") as HTMLInputElement).value = String(needs); ($("spend") as HTMLInputElement).value = String(spend); };

for (const id of ["pay", "needs", "spend"]) $(id).addEventListener("input", () => { stopPlay(); sync(); });
$("scrub").addEventListener("input", (e) => { stopPlay(); S.k = Number((e.target as HTMLInputElement).value); render(); });
$("play").addEventListener("click", play);
$("levers").addEventListener("click", (e) => {
  const btn = (e.target as HTMLElement).closest<HTMLButtonElement>("button[data-lev]"); if (!btn) return;
  const l = lev.find((x) => x.id === btn.dataset.lev); if (!l) return;
  stopPlay(); setSliders(l.apply.pay, l.apply.needs, l.apply.spend); sync();
});
document.querySelectorAll<HTMLInputElement>('input[name="style"]').forEach((r) => r.addEventListener("change", () => { stopPlay(); S.style = r.value as Style; $("styleBlurb").textContent = STYLES[S.style].blurb; sync(); }));
document.querySelectorAll<HTMLInputElement>('input[name="debt"]').forEach((r) => r.addEventListener("change", () => { stopPlay(); S.debtMode = r.value as "pot" | "monthly"; sync(); }));
for (const [id, key] of [["card", "card"], ["bonus", "bonus"], ["repair", "repair"]] as const) $(id).addEventListener("change", (e) => { stopPlay(); S[key] = (e.target as HTMLInputElement).checked; sync(); });
$("cur").addEventListener("change", (e) => { S.cur = (e.target as HTMLSelectElement).value; setSymbol(S.cur as Sym); sync(); });
$("reset").addEventListener("click", () => {
  stopPlay(); setSliders(DEFAULTS.pay, DEFAULTS.needs, DEFAULTS.spend);
  S.k = 1; for (const id of ["bonus", "repair"]) ($(id) as HTMLInputElement).checked = false; ($("card") as HTMLInputElement).checked = true; S.bonus = S.repair = false; S.card = true; S.debtMode = "pot"; (document.querySelector('input[name="debt"][value="pot"]') as HTMLInputElement).checked = true; sync();
});
$("styleBlurb").textContent = STYLES[S.style].blurb;
($("cur") as HTMLSelectElement).value = S.cur; // the browser's best guess; the visitor can change it
sync();

// copy-to-clipboard for the install snippets
document.querySelectorAll<HTMLButtonElement>("button[data-copy]").forEach((b) => b.addEventListener("click", async () => {
  const target = document.getElementById(b.dataset.copy!); if (!target) return;
  try { await navigator.clipboard.writeText(target.textContent ?? ""); b.textContent = "Copied"; setTimeout(() => (b.textContent = "Copy"), 1600); } catch { /* clipboard blocked */ }
}));

