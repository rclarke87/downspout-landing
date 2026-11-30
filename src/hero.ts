/**
 * The hero card's numbers count up in step with the CSS entrance (see ".ledger.anim" in styles.css), and the whole thing replays every
 * so often while the card is on screen. Nothing runs for people who ask for reduced motion: they get the finished card.
 */
import { money } from "./currency.ts";

const card = document.querySelector<HTMLElement>(".ledger");
const reduced = matchMedia("(prefers-reduced-motion: reduce)").matches;
const REPLAY_MS = 16000;

if (card && !reduced) {
  const counters = [...card.querySelectorAll<HTMLElement>("[data-to]")];
  const fmt = money; // follows the visitor's currency
  const ease = (t: number): number => 1 - Math.pow(1 - t, 3);
  let gen = 0, onScreen = true;

  const run = (): void => {
    const g = ++gen;
    for (const el of counters) {
      const from = Number(el.dataset.from), to = Number(el.dataset.to), at = Number(el.dataset.at) * 1000, dur = Number(el.dataset.dur) * 1000;
      el.textContent = fmt(from); // invisible until its CSS delay ends, so no flash
      window.setTimeout(() => {
        if (g !== gen) return;
        const t0 = performance.now();
        const tick = (now: number): void => {
          if (g !== gen) return;
          const t = Math.min(1, (now - t0) / dur);
          el.textContent = fmt(from + (to - from) * ease(t));
          if (t < 1) requestAnimationFrame(tick);
        };
        requestAnimationFrame(tick);
      }, at);
    }
  };

  window.addEventListener("currencychange", () => { for (const el of counters) if (el.textContent !== fmt(Number(el.dataset.from))) el.textContent = fmt(Number(el.dataset.to)); });
  new IntersectionObserver((entries) => { onScreen = entries.some((e) => e.isIntersecting); }, { threshold: 0.4 }).observe(card);
  run();
  window.setInterval(() => {
    if (!onScreen || document.hidden) return;
    card.classList.remove("anim"); void card.offsetWidth; card.classList.add("anim");
    run();
  }, REPLAY_MS);
}
