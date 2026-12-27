import AxeBuilder from "@axe-core/playwright";
import { expect, test, type Page } from "@playwright/test";

// Routes come from the built sitemap, so every published page is covered as content grows.
async function sitemapPaths(page: Page): Promise<string[]> {
  const res = await page.request.get("/sitemap.xml");
  expect(res.ok()).toBe(true);
  const xml = await res.text();
  return [...xml.matchAll(/<loc>([^<]+)<\/loc>/g)].map((m) => new URL(m[1]!).pathname);
}

/** Elements that stick out past the viewport, ignoring ones inside a scroll container. */
async function overflowing(page: Page) {
  return page.evaluate(() => {
    const vw = document.documentElement.clientWidth;
    const scrolls = (el: Element | null): boolean => {
      for (let e = el; e && e !== document.body; e = e.parentElement) {
        const ox = getComputedStyle(e).overflowX;
        if (ox === "auto" || ox === "scroll" || ox === "hidden" || ox === "clip") return true;
      }
      return false;
    };
    const bad: string[] = [];
    if (document.documentElement.scrollWidth > vw + 1) bad.push(`document scrollWidth ${document.documentElement.scrollWidth} > ${vw}`);
    for (const el of Array.from(document.body.querySelectorAll("*"))) {
      const r = el.getBoundingClientRect();
      if (r.width === 0 || r.height === 0) continue;
      if (r.right > vw + 1 && !scrolls(el.parentElement)) {
        bad.push(`${el.tagName.toLowerCase()}${el.id ? `#${el.id}` : ""}.${String(el.getAttribute("class") ?? "").split(" ").slice(0, 3).join(".")} right=${Math.round(r.right)}`);
      }
    }
    return bad.slice(0, 10);
  });
}

// Split into independent shards so workers can share the pages; together they cover every one.
const SHARDS = 6;
for (let shard = 0; shard < SHARDS; shard++)
test(`every page in the sitemap loads, passes axe and fits the viewport (${shard + 1}/${SHARDS})`, async ({ page }) => {
  test.setTimeout(240_000);
  // Record layout shifts from the very first paint, before React hydrates.
  await page.addInitScript(() => {
    const w = window as unknown as { __cls: number };
    w.__cls = 0;
    new PerformanceObserver((list) => {
      for (const e of list.getEntries() as unknown as Array<{ value: number; hadRecentInput: boolean }>) {
        if (!e.hadRecentInput) w.__cls += e.value;
      }
    }).observe({ type: "layout-shift", buffered: true });
  });
  // The search index also lists drafts when they're visible locally, which the sitemap never does.
  const index = (await (await page.request.get("/search.json")).json()) as Array<{ type: string; url: string }>;
  const content = index.filter((d) => d.type === "post" || d.type === "note").map((d) => d.url);
  const all = [...new Set([...(await sitemapPaths(page)), ...content]), "/this-page-does-not-exist"];
  expect(all.length).toBeGreaterThan(SHARDS);
  const paths = all.filter((_, i) => i % SHARDS === shard);
  for (const path of paths) {
    const errors: string[] = [];
    page.removeAllListeners("pageerror");
    page.on("pageerror", (e) => errors.push(e.message));
    const res = await page.goto(path);
    expect(res?.status(), path).toBe(path === "/this-page-does-not-exist" ? 404 : 200);
    await page.waitForLoadState("networkidle");
    await page.evaluate(() => document.fonts.ready);
    await page.waitForTimeout(300);
    const cls = await page.evaluate(() => (window as unknown as { __cls: number }).__cls);
    expect(cls, `layout shift on ${path}`).toBeLessThan(0.1);

    const axe = await new AxeBuilder({ page }).withTags(["wcag2a", "wcag2aa", "wcag21a", "wcag21aa", "wcag22aa"]).analyze();
    const violations = axe.violations.map((v) => `${v.id}: ${v.nodes.length} node(s), e.g. ${v.nodes[0]?.target.join(" ")}`);
    expect(violations, `axe on ${path}`).toEqual([]);

    expect(await overflowing(page), `overflow on ${path}`).toEqual([]);

    // Link text has to make sense out of context (screen-reader link lists, Lighthouse SEO).
    const vague = await page.$$eval("a", (as) =>
      as
        .map((a) => (a.getAttribute("aria-label") ?? a.textContent ?? "").replace(/[→↗›]/g, "").trim().toLowerCase())
        .filter((t) => ["more", "here", "click here", "read more", "learn more", "link", "this"].includes(t)),
    );
    expect(vague, `non-descriptive link text on ${path}`).toEqual([]);
    expect(errors, `page errors on ${path}`).toEqual([]);
  }
});

test("a post with a wide table still fits when fonts are wider than ours", async ({ page }) => {
  await page.goto("/blog/spec-decode-preemption");
  await page.addStyleTag({ content: "body, .prose :not(pre, code, .katex *) { font-family: Verdana, 'DejaVu Sans', sans-serif !important; }" });
  expect(await overflowing(page)).toEqual([]);
});

test("pages stay white when the system is in dark mode", async ({ page }) => {
  await page.emulateMedia({ colorScheme: "dark" });
  for (const path of ["/", "/projects", "/resume", "/resources", "/lab", "/blog/spec-decode-preemption"]) {
    await page.goto(path);
    expect(await page.evaluate(() => getComputedStyle(document.documentElement).backgroundColor), path).toBe("rgb(255, 255, 255)");
    expect(await page.evaluate(() => getComputedStyle(document.documentElement).colorScheme), path).toBe("light");
  }
});

test("the header marks the current section", async ({ page }) => {
  for (const [path, href] of [["/resources", "/resources"], ["/blog/spec-decode-preemption", "/blog"], ["/about", "/about"]] as const) {
    await page.goto(path);
    const marked = await page.$$eval("header nav[aria-label=Main] a", (as) => as.filter((a) => getComputedStyle(a).fontWeight === "700").map((a) => a.getAttribute("href")));
    expect(marked, path).toEqual([href]);
  }
});

test("posts open with the strips drawn from their data", async ({ page }) => {
  await page.goto("/blog");
  const strips = await page.$$eval("main .entries .strip", (figures) => figures.map((f) => f.querySelectorAll("path").length));
  expect(strips.length).toBeGreaterThan(0);
  for (const paths of strips) expect(paths).toBeGreaterThan(0);
});

test("the home page shows who merged my code and what moved lately", async ({ page }) => {
  await page.goto("/");
  const links = page.locator(".merged-into a");
  expect(await links.count()).toBeGreaterThan(0);
  for (const href of await links.evaluateAll((as) => as.map((a) => a.getAttribute("href")!))) expect(href).toMatch(/^https:\/\/github\.com\/.+\/pulls\?q=/);
  await expect(page.locator(".lately")).toContainText("In the 30 days to");
});

test("pages with nothing interactive ship no JavaScript", async ({ page }) => {
  for (const path of ["/", "/blog", "/notes", "/projects", "/resume", "/timeline", "/resources", "/topics", "/open-source", "/about", "/now", "/blog/open-source-lessons"]) {
    const html = await (await page.request.get(path)).text();
    const scripts = [...html.matchAll(/<script\b([^>]*)>/g)].map((m) => m[1]!).filter((a) => !a.includes("application/ld+json"));
    expect(scripts, path).toEqual([]);
    expect(html, path).toMatch(/<head>.*<link rel="icon".*<\/head>/s);
  }
});

test("interactive pages still hydrate", async ({ page }) => {
  await page.goto("/lab");
  const radio = page.getByRole("radio", { checked: false }).first();
  const name = await radio.textContent();
  await expect(async () => {
    await page.getByRole("radio", { name: name!.trim(), exact: true }).first().click();
    await expect(page.getByRole("radio", { name: name!.trim(), exact: true }).first()).toBeChecked({ timeout: 500 });
  }).toPass();
});

test("search finds pages, posts and resources", async ({ page }) => {
  await page.goto("/search");
  const input = page.getByRole("searchbox");
  await input.fill("PagedAttention");
  await expect(page.locator("main li a").first()).toContainText("PagedAttention");
  await expect(page.getByRole("status")).toContainText(/result/);

  const index = (await (await page.request.get("/search.json")).json()) as Array<{ type: string; title: string; url: string }>;
  const post = index.find((d) => d.type === "post")!;
  await input.fill(post.title);
  await expect(page.locator("main li a").first()).toHaveText(post.title);
  await page.locator("main li a").first().click();
  await expect(page).toHaveURL(new RegExp(`${post.url}$`));

  await page.goto("/search?q=open+source");
  await expect(page.locator("main li a").first()).toBeVisible();
});

test("every #anchor link on the long index pages has a target", async ({ page }) => {
  for (const path of ["/resources", "/timeline", "/lab", "/blog/aibrix-router-lag"]) {
    await page.goto(path);
    const missing = await page.$$eval('a[href^="#"]', (as) => as.map((a) => a.getAttribute("href")!.slice(1)).filter((id) => !document.getElementById(id)));
    expect(missing, path).toEqual([]);
  }
});

test("feeds, robots and the search index are served", async ({ page }) => {
  for (const [path, type] of [
    ["/rss.xml", /rss\+xml/],
    ["/feed.json", /feed\+json/],
    ["/robots.txt", /text\/plain/],
    ["/search.json", /json/],
    ["/sitemap.xml", /xml/],
  ] as const) {
    const res = await page.request.get(path);
    expect(res.status(), path).toBe(200);
    expect(res.headers()["content-type"], path).toMatch(type);
  }
  const robots = await (await page.request.get("/robots.txt")).text();
  // A build with drafts visible must never be indexed; a real build must point at the sitemap.
  if (process.env.SHOW_DRAFTS === "1") expect(robots).toContain("Disallow: /");
  else expect(robots).toContain("Sitemap:");
});
