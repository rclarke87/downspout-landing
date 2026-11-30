import { describe, expect, test } from "bun:test";
import { readFileSync } from "node:fs";
import { guessCurrency } from "../src/currency.ts";

describe("guessing the visitor's currency from what the browser already knows", () => {
  test("the UK gets pounds", () => {
    for (const tz of ["Europe/London", "Europe/Belfast", "Europe/Jersey", "Europe/Isle_of_Man"]) expect(guessCurrency(tz)).toBe("£");
  });
  test("the euro area gets euros", () => {
    for (const tz of ["Europe/Berlin", "Europe/Paris", "Europe/Dublin", "Europe/Madrid", "Europe/Sofia", "Atlantic/Azores"]) expect(guessCurrency(tz)).toBe("€");
  });
  test("elsewhere in Europe gets the nearest of the three, euros", () => {
    expect(guessCurrency("Europe/Warsaw")).toBe("€");
    expect(guessCurrency("Europe/Zurich")).toBe("€");
  });
  test("everywhere else gets dollars", () => {
    for (const tz of ["America/New_York", "America/Chicago", "Asia/Tokyo", "Australia/Sydney", "Pacific/Auckland"]) expect(guessCurrency(tz)).toBe("$");
  });
  test("timezone beats language: an English speaker living in Germany sees euros", () => {
    expect(guessCurrency("Europe/Berlin", "en-US")).toBe("€");
    expect(guessCurrency("America/New_York", "en-GB")).toBe("$");
  });
  test("with no timezone it falls back to the language's region", () => {
    expect(guessCurrency(undefined, "en-GB")).toBe("£");
    expect(guessCurrency(undefined, "de-DE")).toBe("€");
    expect(guessCurrency(undefined, "de")).toBe("€");
    expect(guessCurrency(undefined, "en-US")).toBe("$");
  });
  test("knowing nothing, or something unreadable, keeps the page default", () => {
    expect(guessCurrency()).toBe("£");
    expect(guessCurrency(undefined, "!!not a tag!!")).toBe("£");
  });
});

describe("the page copy follows the visitor's currency", () => {
  const html = readFileSync("src/index.html", "utf8");
  test("no pound sign is hard-coded outside the places that are meant to name currencies", () => {
    const stripped = html
      .replace(/<span class="money"[^>]*>[^<]*<\/span>/g, "")   // follows the visitor
      .replace(/<span data-from[^>]*>[^<]*<\/span>/g, "")        // the hero card's counters follow the visitor
      .replace(/<option>[^<]*<\/option>/g, "")                   // the selector lists all three
      .replace(/<p class="tag">Sample data[^<]*<\/p>/, "");      // names the currencies the app supports
    expect(stripped).not.toContain("£");
  });
  test("the demo's selector starts from the guess and updates the whole page", () => {
    const demo = readFileSync("src/demo.ts", "utf8");
    expect(demo).toContain("symbol()");
    expect(demo).toContain("setSymbol(S.cur");
  });
});
