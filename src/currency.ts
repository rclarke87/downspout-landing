/**
 * Pick the visitor's currency without asking anyone: no network, no geo-IP, just what the browser already exposes.
 * Timezone is the better clue (it says where you are, language only says what you speak), so it goes first.
 * Only three currencies exist in the demo, so anything else lands on the nearest of the three. The demo's selector overrides all of it.
 */
export type Sym = "£" | "$" | "€";

const UK_TZ = /^Europe\/(London|Belfast|Jersey|Guernsey|Isle_of_Man)$/;
const EURO_TZ = /^(Europe\/(Amsterdam|Andorra|Athens|Berlin|Bratislava|Brussels|Dublin|Helsinki|Lisbon|Ljubljana|Luxembourg|Madrid|Malta|Monaco|Paris|Podgorica|Riga|Rome|San_Marino|Sofia|Tallinn|Vatican|Vienna|Vilnius|Zagreb)|Atlantic\/(Azores|Madeira)|Africa\/Ceuta)$/;
const UK_REGIONS = new Set(["GB", "IM", "JE", "GG"]);
const EURO_REGIONS = new Set(["AT", "BE", "BG", "HR", "CY", "EE", "FI", "FR", "DE", "GR", "IE", "IT", "LV", "LT", "LU", "MT", "NL", "PT", "SK", "SI", "ES", "AD", "MC", "SM", "VA", "ME"]);

/** Pure so it can be tested: give it a timezone and/or a language tag, get a symbol. Nothing known means the page default, £. */
export function guessCurrency(timeZone?: string, language?: string): Sym {
  if (timeZone) {
    if (UK_TZ.test(timeZone)) return "£";
    if (EURO_TZ.test(timeZone) || timeZone.startsWith("Europe/")) return "€"; // the rest of Europe: nearest of the three
    return "$";
  }
  if (language) {
    try {
      const region = new Intl.Locale(language).maximize().region ?? "";
      if (UK_REGIONS.has(region)) return "£";
      if (EURO_REGIONS.has(region)) return "€";
      if (region) return "$";
    } catch { /* odd language tag: fall through */ }
  }
  return "£";
}

export const detect = (): Sym => {
  let tz: string | undefined;
  try { tz = Intl.DateTimeFormat().resolvedOptions().timeZone; } catch { /* very old browser */ }
  return guessCurrency(tz, typeof navigator === "undefined" ? undefined : navigator.language);
};

let current: Sym = "£";
export const symbol = (): Sym => current;
export const money = (n: number): string => current + Math.round(n).toLocaleString("en-GB");

/** Set the page-wide currency: every <span class="money" data-n="200"> is rewritten, and listeners are told. */
export function setSymbol(s: Sym): void {
  current = s;
  document.querySelectorAll<HTMLElement>(".money[data-n]").forEach((el) => { el.textContent = money(Number(el.dataset.n)); });
  window.dispatchEvent(new CustomEvent("currencychange"));
}

if (typeof document !== "undefined") setSymbol(detect());
