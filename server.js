import { createServer } from "node:http";
import { appendFile, readFile } from "node:fs/promises";
import { extname, join, normalize } from "node:path";
import { fileURLToPath } from "node:url";

const port = Number(process.env.PORT || 4173);
const root = fileURLToPath(new URL("./dist", import.meta.url));
const aiHotUserAgent =
  "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/124.0.0.0 Safari/537.36 aihot-skill/0.2.0";

const mimeTypes = {
  ".html": "text/html; charset=utf-8",
  ".js": "text/javascript; charset=utf-8",
  ".css": "text/css; charset=utf-8",
  ".json": "application/json; charset=utf-8",
  ".svg": "image/svg+xml",
  ".png": "image/png",
  ".jpg": "image/jpeg",
  ".jpeg": "image/jpeg",
  ".webp": "image/webp",
  ".ico": "image/x-icon",
};

createServer(async (request, response) => {
  try {
    const url = new URL(request.url || "/", `http://${request.headers.host}`);
    logRequest(request, url).catch(() => {});

    if (url.pathname === "/debug.html") {
      response.writeHead(200, { "Content-Type": "text/html; charset=utf-8", "Cache-Control": "no-store" });
      response.end(`<!doctype html>
<html lang="zh-CN">
  <head>
    <meta charset="utf-8" />
    <meta name="viewport" content="width=device-width, initial-scale=1" />
    <title>Codex Browser Debug</title>
    <style>
      body { margin: 0; padding: 32px; background: #101418; color: #eef6ff; font-family: system-ui, sans-serif; }
      main { max-width: 720px; }
      code { color: #73f7ff; }
    </style>
  </head>
  <body>
    <main>
      <h1>Codex Browser Debug</h1>
      <p>这是一个无 React、无外部资源、无接口请求的极简诊断页。</p>
      <p>如果打开 <code>/debug.html</code> 也闪退，问题不在网站代码。</p>
    </main>
  </body>
</html>`);
      return;
    }

    if (url.pathname === "/no-js.html") {
      await serveNoJs(response);
      return;
    }

    if (url.pathname.startsWith("/api/aihot/")) {
      await proxyAiHot(url, response);
      return;
    }

    await serveStatic(url.pathname, response);
  } catch (error) {
    response.writeHead(500, { "Content-Type": "text/plain; charset=utf-8" });
    response.end("服务器暂时不可用");
  }
}).listen(port, "127.0.0.1", () => {
  console.log(`Cyber AI Hot stable server: http://127.0.0.1:${port}/`);
});

async function logRequest(request, url) {
  const line = `${new Date().toISOString()} ${request.method} ${url.pathname}${url.search} ${request.headers["user-agent"] || ""}\n`;
  await appendFile(new URL("./server-requests.log", import.meta.url), line, "utf8");
}

async function proxyAiHot(url, response) {
  const targetPath = url.pathname.replace(/^\/api\/aihot/, "/api/public");
  const targetUrl = `https://aihot.virxact.com${targetPath}${url.search}`;
  const upstream = await fetch(targetUrl, {
    headers: {
      "User-Agent": aiHotUserAgent,
      Accept: "application/json",
    },
  });

  const body = await upstream.arrayBuffer();
  response.writeHead(upstream.status, {
    "Content-Type": upstream.headers.get("content-type") || "application/json; charset=utf-8",
    "Cache-Control": "no-store",
  });
  response.end(Buffer.from(body));
}

async function serveStatic(pathname, response) {
  const cleanPath = pathname === "/" ? "/index.html" : pathname;
  const filePath = normalize(join(root, cleanPath));

  if (!filePath.startsWith(root)) {
    response.writeHead(403, { "Content-Type": "text/plain; charset=utf-8" });
    response.end("Forbidden");
    return;
  }

  try {
    const file = await readFile(filePath);
    response.writeHead(200, {
      "Content-Type": mimeTypes[extname(filePath)] || "application/octet-stream",
      "Cache-Control": "no-store",
    });
    response.end(file);
  } catch {
    const index = await readFile(join(root, "index.html"));
    response.writeHead(200, {
      "Content-Type": "text/html; charset=utf-8",
      "Cache-Control": "no-store",
    });
    response.end(index);
  }
}

async function serveNoJs(response) {
  const upstream = await fetch("https://aihot.virxact.com/api/public/items?mode=selected&take=20", {
    headers: {
      "User-Agent": aiHotUserAgent,
      Accept: "application/json",
    },
  });
  const payload = await upstream.json();
  const items = (payload.items || []).map((item) => {
    const score = typeof item.score === "number" ? item.score : "--";
    return `<article>
      <strong>${escapeHtml(String(score))}</strong>
      <h2>${escapeHtml(item.title || "")}</h2>
      <p>${escapeHtml(item.summary || "")}</p>
      <a href="${escapeHtml(item.url || "#")}">原文</a>
    </article>`;
  });

  response.writeHead(200, { "Content-Type": "text/html; charset=utf-8", "Cache-Control": "no-store" });
  response.end(`<!doctype html>
<html lang="zh-CN">
  <head>
    <meta charset="utf-8" />
    <meta name="viewport" content="width=device-width, initial-scale=1" />
    <title>Cyber AI Hot No JS</title>
    <style>
      body { margin: 0; padding: 24px; background: #05070b; color: #ecf7ff; font-family: system-ui, sans-serif; }
      main { max-width: 980px; margin: auto; }
      article { border: 1px solid #234; border-radius: 8px; padding: 16px; margin: 12px 0; background: #0b111a; }
      strong { color: #22f6ff; }
      a { color: #ff4f7b; }
    </style>
  </head>
  <body>
    <main>
      <h1>Cyber AI Hot 无 JS 诊断版</h1>
      <p>这个页面由本地服务端直接渲染，不运行前端 JavaScript。</p>
      ${items.join("")}
    </main>
  </body>
</html>`);
}

function escapeHtml(value) {
  return value.replace(/[&<>"']/g, (char) => {
    return {
      "&": "&amp;",
      "<": "&lt;",
      ">": "&gt;",
      '"': "&quot;",
      "'": "&#39;",
    }[char];
  });
}
