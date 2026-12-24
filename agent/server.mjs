// Local server: serves web/ and adds the sentence reader. Usage: node agent/server.mjs  (http://localhost:8080)
// Settings come from the environment: SPESH_LLM_URL, SPESH_LLM_MODEL, SPESH_LLM_KEY, PORT.
import fs from "node:fs";
import http from "node:http";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { config, parseWithModel } from "./llm.mjs";

const WEB = path.resolve(fileURLToPath(new URL("../web", import.meta.url)));
const TYPES = { ".html": "text/html; charset=utf-8", ".js": "text/javascript", ".css": "text/css", ".json": "application/json", ".png": "image/png", ".jpg": "image/jpeg", ".webp": "image/webp" };
// Monitoring: counts and timings only. Sentences are never stored.
const stats = { requests: 0, modelFailures: 0, unsupported: 0, ms: [] };
const pct = (p) => { const a = [...stats.ms].sort((x, y) => x - y); return a.length ? Math.round(a[Math.min(a.length - 1, Math.floor(a.length * p))]) : null; };
const json = (res, code, body) => { res.writeHead(code, { "Content-Type": "application/json" }); res.end(JSON.stringify(body)); };

export const server = http.createServer((req, res) => {
  const url = new URL(req.url, "http://localhost");
  if (url.pathname === "/api/health") return json(res, 200, { reader: true });
  if (url.pathname === "/api/stats") return json(res, 200, { model: config.model, prompt: config.prompt, requests: stats.requests, modelFailures: stats.modelFailures, withUnsupported: stats.unsupported, p50ms: pct(0.5), p95ms: pct(0.95) });
  if (url.pathname === "/api/parse" && req.method === "POST") {
    let body = "";
    req.on("data", (d) => { body += d; if (body.length > 4000) req.destroy(); });
    req.on("end", async () => {
      let text;
      try { text = JSON.parse(body).text; } catch { /* handled below */ }
      if (typeof text !== "string" || !text.trim()) return json(res, 400, { error: "text is required" });
      const r = await parseWithModel(text);
      stats.requests++; stats.ms.push(r.ms); if (stats.ms.length > 1000) stats.ms.shift();
      if (r.source !== "model") { stats.modelFailures++; console.error("model failed:", r.error); }
      if (r.request.unsupported.length) stats.unsupported++;
      json(res, 200, { request: r.request, source: r.source, ms: Math.round(r.ms) });
    });
    return;
  }
  const file = path.resolve(WEB, "." + decodeURIComponent(url.pathname === "/" ? "/index.html" : url.pathname));
  if (!file.startsWith(WEB + path.sep) || !fs.existsSync(file) || !fs.statSync(file).isFile()) { res.writeHead(404); return res.end("not found"); }
  res.writeHead(200, { "Content-Type": TYPES[path.extname(file)] || "application/octet-stream" });
  fs.createReadStream(file).pipe(res);
});

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const port = Number(process.env.PORT || 8080);
  server.listen(port, "127.0.0.1", () => console.log(`http://localhost:${port}  model: ${config.model}  prompt: ${config.prompt}`));
}
