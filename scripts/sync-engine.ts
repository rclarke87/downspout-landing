/**
 * Copies the real money engine from the app repo into vendor/, so the demo runs the same code as the product.
 * Usage: bun run sync-engine [path-to-downspout-repo]   (default: ../downspout, or $ENGINE_DIR)
 */
import { copyFileSync, mkdirSync, writeFileSync } from "node:fs";
import { join, resolve } from "node:path";

const src = resolve(process.argv[2] ?? process.env.ENGINE_DIR ?? "../downspout");
mkdirSync("vendor", { recursive: true });
for (const f of ["model.ts", "templates.ts"]) copyFileSync(join(src, "src/shared", f), join("vendor", f));
const rev = Bun.spawnSync(["git", "-C", src, "describe", "--always", "--dirty"]).stdout.toString().trim() || "unknown";
const ver = JSON.parse(await Bun.file(join(src, "package.json")).text()).version;
writeFileSync("vendor/ENGINE_VERSION", `downspout ${ver} (${rev})\n`);
console.log(`synced engine from ${src}: ${ver} (${rev})`);
