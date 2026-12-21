const UA = { "user-agent": "SeoAnalyser/1.0 (student project)" };
const isPublic = u => /^https?:$/.test(u.protocol) && !u.port && u.hostname.includes(".") &&
  !/^[\d.]+$|\[|\.(local|internal)$|localhost/.test(u.hostname);
const get = async url => {
  for (let i = 0; i < 5; i++) {
    const u = new URL(url);
    if (!isPublic(u)) throw Error("Only public website addresses are allowed");
    const r = await fetch(u, { headers: UA, redirect: "manual", signal: AbortSignal.timeout(7000) });
    const next = r.headers.get("location");
    if (r.status < 300 || r.status >= 400 || !next) return { r, url: u.href };
    url = new URL(next, u).href;
  }
  throw Error("Too many redirects");
};
const blocked = txt => txt.split(/\n\s*\n/).some(g => /user-agent:\s*\*/i.test(g) && /^disallow:\s*\/\s*$/im.test(g));
export default async req => {
  try {
    const target = new URL(req.url).searchParams.get("url");
    const robots = await get(new URL("/robots.txt", target).href).catch(() => null);
    const rules = robots?.r.ok ? await robots.r.text() : "";
    if (blocked(rules)) throw Error("Site does not allow bots");
    const start = Date.now();
    const { r, url } = await get(target);
    if (!r.ok) throw Error("Site returned error " + r.status);
    const html = (await r.text()).slice(0, 1500000);
    const seconds = (Date.now() - start) / 1000;
    const map = await get(new URL("/sitemap.xml", url).href).catch(() => null);
    return Response.json({ html, url, seconds, robots: /user-agent:/i.test(rules),
      sitemap: /sitemap:/i.test(rules) || !!(map?.r.ok && /<(urlset|sitemapindex)/.test(await map.r.text())) });
  } catch (e) {
    return Response.json({ error: e.message }, { status: 400 });
  }
};
export const config = { path: "/api/fetch" };
