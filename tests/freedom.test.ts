import { describe, expect, test } from "bun:test";
import { readFileSync } from "node:fs";
import { MONTHLY_PAYMENT, levers, makeRun, span, type Inputs } from "../src/freedom.ts";

const html = readFileSync("src/index.html", "utf8");
const BASE = "2026-12";
const start: Inputs = { cur: "£", pay: 3000, needs: 1500, spend: 500, style: "balanced", card: true, debtMode: "pot", bonus: false, repair: false };

describe("the freedom date", () => {
  test("is the month the freedom fund alone covers a year of essentials", () => {
    const r = makeRun(start, BASE);
    expect(r.flow).toBe(910);
    expect(r.hit).not.toBeNull();
    const st = r.sim.st[r.hit!]!;
    expect((st.bal["freedom"] ?? 0)).toBeGreaterThanOrEqual(12 * (start.needs + 0) - 1);
    expect(r.hit).toBeGreaterThan(12);
  });
  test("never arrives when nothing is left over", () => {
    const r = makeRun({ ...start, pay: 2000 }, BASE);
    expect(r.flow).toBeLessThanOrEqual(0);
    expect(r.hit).toBeNull();
  });
  test("more flow always means an earlier date", () => {
    const hits = [0, 200, 400, 800].map((x) => makeRun({ ...start, spend: 500 - Math.min(500, x) }, BASE).hit!);
    for (let i = 1; i < hits.length; i++) expect(hits[i]!).toBeLessThanOrEqual(hits[i - 1]!);
  });
});

describe("the claim on the page: cutting essentials wins twice", () => {
  const now = makeRun(start, BASE);
  const by = Object.fromEntries(levers(start, BASE, now).map((l) => [l.id, l.sooner]));
  test("the same £200 from essentials beats spending less or earning more", () => {
    expect(by["needs"]!).toBeGreaterThan(by["spend"]!);
    expect(by["needs"]!).toBeGreaterThan(by["pay"]!);
  });
  test("the page's own numbers (nine months against five) still match the engine", () => {
    expect(by["needs"]).toBe(9);
    expect(by["spend"]).toBe(5);
    expect(html).toContain("nine months sooner");
    expect(html).toContain("five months sooner");
  });
});

describe("span", () => {
  test("reads like a person would say it", () => {
    expect(span(0)).toBe("now");
    expect(span(1)).toBe("1 month");
    expect(span(11)).toBe("11 months");
    expect(span(12)).toBe("1 year");
    expect(span(30)).toBe("2 years 6 months");
  });
});

describe("the message", () => {
  test("says who it is not for, and talks about flow", () => {
    expect(html).toMatch(/not for spendthrifts/i);
    expect(html).toMatch(/watch the flow, not the balance/i);
    expect(html).toMatch(/F-you money/);
  });
  test("keeps the swearing out of titles and metadata", () => {
    const head = html.slice(0, html.indexOf("</head>"));
    expect(head).not.toMatch(/f-you|fuck/i);
  });
  test("no longer claims it is for people who like to spend", () => {
    expect(html).not.toMatch(/Both\. It only cares what is left over/);
  });
  test("does not shout the whole demo at screen readers on every slider tick", () => {
    expect(html).not.toMatch(/id="(flow|stats)"[^>]*aria-live/);
    expect(html).toMatch(/id="say"[^>]*aria-live="polite"/);
  });
});

describe("paying the card a fixed amount each month instead of saving a pot", () => {
  const monthly = makeRun({ ...start, debtMode: "monthly" }, BASE);
  test("has no payoff pot, and the payment comes out before the flow is counted", () => {
    expect(monthly.model.buckets.some((b) => b.debtId)).toBe(false);
    expect(monthly.flow).toBe(3000 - 1500 - 500 - MONTHLY_PAYMENT);
  });
  test("still clears the card, and the freed payment joins the flow afterwards", () => {
    const cleared = monthly.sim.st.findIndex((s) => (s.debt["debt1"] ?? 1) <= 0.005);
    expect(cleared).toBeGreaterThan(0);
    const pool = (k: number) => monthly.sim.al[k]?.info[monthly.model.buckets[0]!.id]?.pool ?? 0;
    expect(pool(cleared + 1)).toBeGreaterThan(pool(1));
  });
  test("is a choice the page offers, and says the pot is optional", () => {
    expect(html).toContain('name="debt" value="monthly"');
    expect(html).toMatch(/The pot is optional/);
    expect(html).toMatch(/Add as many as you have/);
  });
});

describe("the hero", () => {
  test("leads with a line that has a point of view, not a neutral question", () => {
    expect(html).toMatch(/<h1>Spare money runs downhill\. Aim it\.<\/h1>/);
    expect(html).toMatch(/<title>Downspout: spare money runs downhill/);
  });
  test("the card's finished numbers are in the markup, so reduced-motion and no-JS visitors see the real card", () => {
    expect(html).toMatch(/data-to="1000"[^>]*>£1,000<\/span> in 1 transfer/);
    expect(readFileSync("src/styles.css", "utf8")).toMatch(/@media \(prefers-reduced-motion: no-preference\) \{\s*\.ledger\.anim/);
    expect(readFileSync("src/hero.ts", "utf8")).toMatch(/prefers-reduced-motion: reduce/);
  });
});

describe("two buckets at one priority", () => {
  test("is explained in plain words, not as a 'shared priority'", () => {
    expect(html).not.toMatch(/Shared priority/i);
    expect(html).toMatch(/<dt>Sharing<\/dt><dd>Sometimes two buckets matter equally/);
  });
  test("the demo labels the stage and puts each bucket's own share on its tank", () => {
    const src = readFileSync("src/demo.ts", "utf8");
    expect(src).toContain("these fill together");
    expect(src).toContain('% share"');
    expect(src).not.toMatch(/"\s*·\s*shared "/);
  });
});

describe("once a month", () => {
  test("says what the method replaces, before it explains the steps", () => {
    expect(html).toMatch(/Endless optimising is not a plan\./);
    expect(html.indexOf("Endless optimising is not a plan.")).toBeLessThan(html.indexOf("<h3>Type your balances</h3>"));
    expect(html).toMatch(/Think about money hard, briefly, so you can stop\./);
  });
});

describe("running it", () => {
  test("points people new to Docker at Docker's own install guide", () => {
    expect(html).toMatch(/New to it\?[^<]*<a href="https:\/\/docs\.docker\.com\/get-docker\/" rel="noopener">install guide<\/a>/);
  });
});

describe("keeps the first run simple", () => {
  test("does not push HTTPS or reverse proxies at newcomers (that is for the self-hosting guide)", () => {
    const body = html.replace(/<[^>]+>/g, " ");
    expect(body).not.toMatch(/https\s+behind|traefik|caddy|nginx|reverse proxy/i);
  });
});

describe("where it runs", () => {
  test("names the machines (Macs included) instead of claiming it runs everywhere", () => {
    expect(html).toMatch(/Intel and Apple silicon Macs/);
    expect(html).not.toMatch(/runs everywhere/i);
  });
});

describe("the run-it heading", () => {
  test("promises privacy, and the facts under it back that up", () => {
    expect(html).toMatch(/<h2>One container, one volume, always private\.<\/h2>/);
    expect(html).toMatch(/No analytics, no update check, no third-party fonts or scripts/);
  });
});

describe("the beer section", () => {
  test("is its own section, after the questions and before the closing call to action", () => {
    const i = html.indexOf('id="beer"');
    expect(i).toBeGreaterThan(html.indexOf('id="faq"'));
    expect(i).toBeLessThan(html.indexOf('id="start"'));
    expect(html.slice(i, html.indexOf("</section>", i))).toContain("https://ko-fi.com/spinstatedev");
  });
  test("asks warmly and says nothing is locked behind it", () => {
    expect(html).toMatch(/nothing locked behind a payment/);
    expect(html).toMatch(/no pressure, and nothing changes/);
  });
});

describe("the closing line", () => {
  test("has a point of view and echoes the hero's downhill image", () => {
    const start = html.slice(html.indexOf('id="start"'), html.indexOf("</section>", html.indexOf('id="start"')));
    expect(start).toContain("Somebody is waiting at the bottom of your month with their hand out. Get there first.");
    expect(html).not.toMatch(/redesign the economy/i);
  });
});

describe("the demo does not pretend to be the whole product", () => {
  const appStart = html.indexOf('id="app"');
  test("a bridge under the demo and a real-app section right after it", () => {
    expect(html.indexOf('class="bridge"')).toBeGreaterThan(html.indexOf('id="demo"'));
    expect(html.indexOf('class="bridge"')).toBeLessThan(appStart);
    expect(appStart).toBeLessThan(html.indexOf('id="why"'));
    expect(html).toMatch(/That was the engine\. This is the app\./);
  });
  test("the demo intro says it is the app's engine", () => {
    expect(html).toMatch(/planning engine from the Downspout app, running right here in your browser/);
  });
  test("every screenshot exists, is local, has alt text and real dimensions", () => {
    const imgs = [...html.matchAll(/<img src="(\/app\/[^"]+)" width="(\d+)" height="(\d+)"[^>]*alt="([^"]{20,})"/g)];
    expect(imgs.length).toBe(3);
    for (const [, src] of imgs) expect(Bun.file("public" + src).size).toBeGreaterThan(10_000);
  });
  test("every section number is unique and in order", () => {
    const nums = [...html.matchAll(/class="eyebrow">(\d\d) · /g)].map((m) => Number(m[1]));
    expect(nums).toEqual([1, 2, 3, 4, 5, 6, 7, 8, 9]);
  });
});

describe("the share image and screenshots are current", () => {
  test("og.png is the 1200x630 social card", () => {
    const b = readFileSync("public/og.png");
    expect(b.readUInt32BE(16)).toBe(1200);
    expect(b.readUInt32BE(20)).toBe(630);
  });
  test("the screenshots say priority (the app no longer says tier) and the caption names all three currencies", () => {
    expect(html).toMatch(/Sample data\. The app works in £, \$ and €\./);
  });
});
