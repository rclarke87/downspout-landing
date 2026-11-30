import { describe, expect, test } from "bun:test";
import { existsSync, readFileSync, readdirSync } from "node:fs";

describe("the build names its assets by content, so a cached old script can never meet a new page", () => {
  const run = Bun.spawnSync(["bun", "scripts/build.ts"]);
  const html = existsSync("dist/index.html") ? readFileSync("dist/index.html", "utf8") : "";

  test("builds", () => { expect(run.exitCode).toBe(0); });
  test("index.html points at hashed files that exist", () => {
    const js = html.match(/src="\/(demo\.[0-9a-f]{10}\.js)"/)?.[1];
    const css = html.match(/href="\/(styles\.[0-9a-f]{10}\.css)"/)?.[1];
    expect(js).toBeDefined();
    expect(css).toBeDefined();
    expect(existsSync("dist/" + js)).toBe(true);
    expect(existsSync("dist/" + css)).toBe(true);
  });
  test("there is no unhashed demo.js or styles.css left to go stale", () => {
    const files = readdirSync("dist");
    expect(files).not.toContain("demo.js");
    expect(files).not.toContain("styles.css");
  });
  test("the hash is of the content: change the source and the name changes", () => {
    const hashOf = (s: string) => new Bun.CryptoHasher("sha256").update(s).digest("hex").slice(0, 10);
    const css = readFileSync("src/styles.css", "utf8");
    expect(hashOf(css)).not.toBe(hashOf(css + " "));
    expect(html).toContain(`styles.${hashOf(css)}.css`);
  });
});
