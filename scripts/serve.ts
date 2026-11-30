const port = Number(process.env.PORT ?? 8300);
Bun.serve({ port, async fetch(req) {
  const p = new URL(req.url).pathname;
  const f = Bun.file("dist" + (p === "/" ? "/index.html" : p));
  return (await f.exists()) ? new Response(f) : new Response("not found", { status: 404 });
} });
console.log(`landing on http://localhost:${port}`);
