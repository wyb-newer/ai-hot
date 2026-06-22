const aiHotUserAgent =
  "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/124.0.0.0 Safari/537.36 aihot-skill/0.2.0";

export default async function handler(request, response) {
  const path = Array.isArray(request.query.path) ? request.query.path.join("/") : request.query.path || "";
  const query = new URLSearchParams();

  for (const [key, value] of Object.entries(request.query)) {
    if (key === "path") continue;
    if (Array.isArray(value)) {
      value.forEach((item) => query.append(key, item));
    } else if (value !== undefined) {
      query.set(key, value);
    }
  }

  const upstreamUrl = `https://aihot.virxact.com/api/public/${path}${query.size ? `?${query}` : ""}`;

  try {
    const upstream = await fetch(upstreamUrl, {
      headers: {
        "User-Agent": aiHotUserAgent,
        Accept: "application/json",
      },
    });

    const body = await upstream.text();
    response.setHeader("Cache-Control", "s-maxage=300, stale-while-revalidate=600");
    response.setHeader("Content-Type", upstream.headers.get("content-type") || "application/json; charset=utf-8");
    response.status(upstream.status).send(body);
  } catch {
    response.status(502).json({ error: "AI HOT upstream is temporarily unavailable." });
  }
}
