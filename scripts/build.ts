import { cpSync, mkdirSync, readFileSync, renameSync, rmSync, writeFileSync } from "node:fs";

/**
 * Builds dist/. The script and stylesheet get a hash of their contents in the filename (demo.<hash>.js), and index.html is rewritten to point at them.
 * A CDN or browser may keep a file for hours; a new build then has a new URL, so a returning visitor can never get today's HTML with yesterday's script.
 * index.html itself is served no-cache (see nginx.conf), so it is always the one that says which files to use.
 */
const hash = (data: string | Uint8Array): string => new Bun.CryptoHasher("sha256").update(data).digest("hex").slice(0, 10);

rmSync("dist", { recursive: true, force: true });
mkdirSync("dist", { recursive: true });

const out = await Bun.build({ entrypoints: ["src/demo.ts"], outdir: "dist", target: "browser", minify: true, naming: "demo.js" });
if (!out.success) { for (const l of out.logs) console.error(l); process.exit(1); }
const js = `demo.${hash(readFileSync("dist/demo.js"))}.js`;
renameSync("dist/demo.js", `dist/${js}`);

const cssSrc = readFileSync("src/styles.css");
const css = `styles.${hash(cssSrc)}.css`;
writeFileSync(`dist/${css}`, cssSrc);

let html = readFileSync("src/index.html", "utf8");
for (const [plain, hashed] of [["/styles.css", `/${css}`], ["/demo.js", `/${js}`]] as const) {
  if (!html.includes(`"${plain}"`)) throw new Error(`index.html does not reference ${plain}`);
  html = html.replace(`"${plain}"`, `"${hashed}"`);
}
writeFileSync("dist/index.html", html);

cpSync("public", "dist", { recursive: true });
console.log(`built dist/ (${js}, ${css})`);
