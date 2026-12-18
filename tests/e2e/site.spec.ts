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

test("every page in the sitemap loads, passes axe and fits the viewport", async ({ page }) => {
  test.setTimeout(240_000);
  // Record layout shifts from the very first paint, before fonts swap or React hydrates.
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
  const paths = [...new Set([...(await sitemapPaths(page)), ...content]), "/this-page-does-not-exist"];
  expect(paths.length).toBeGreaterThan(5);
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

test("dark theme also passes axe on the home page and a post", async ({ page }) => {
  await page.addInitScript(() => localStorage.setItem("theme", "dark"));
  const index = (await (await page.request.get("/search.json")).json()) as Array<{ type: string; url: string }>;
  const posts = index.filter((d) => d.type === "post").map((d) => d.url);
  for (const path of ["/", "/open-source", ...posts.slice(0, 1)]) {
    await page.goto(path);
    await expect(page.locator("html")).toHaveAttribute("data-theme", "dark");
    const axe = await new AxeBuilder({ page }).withTags(["wcag2a", "wcag2aa"]).analyze();
    expect(axe.violations.map((v) => v.id), `axe (dark) on ${path}`).toEqual([]);
  }
});

test("the theme is applied before first paint and persists", async ({ page }) => {
  await page.addInitScript(() => {
    if (!sessionStorage.getItem("seeded")) {
      localStorage.setItem("theme", "dark");
      sessionStorage.setItem("seeded", "1");
    }
    // Record the theme at the moment the DOM is parsed, before React hydrates.
    document.addEventListener("DOMContentLoaded", () => {
      (window as unknown as { __themeAtParse: string }).__themeAtParse = document.documentElement.dataset.theme ?? "";
    });
  });
  await page.goto("/");
  expect(await page.evaluate(() => (window as unknown as { __themeAtParse: string }).__themeAtParse)).toBe("dark");

  await page.getByRole("button", { name: "Toggle dark theme" }).click();
  await expect(page.locator("html")).toHaveAttribute("data-theme", "light");
  await page.reload();
  await expect(page.locator("html")).toHaveAttribute("data-theme", "light");
});

test("search finds pages and posts from the keyboard", async ({ page }) => {
  await page.goto("/");
  await page.waitForLoadState("networkidle");
  await page.keyboard.press("Control+K");
  const input = page.getByRole("combobox", { name: "Search" });
  await expect(input).toBeFocused();
  await input.fill("open source");
  await expect(page.getByRole("option").first()).toContainText(/open source/i);

  const index = (await (await page.request.get("/search.json")).json()) as Array<{ type: string; title: string; url: string }>;
  const post = index.find((d) => d.type === "post");
  if (post) {
    await input.fill(post.title.split(" ").slice(0, 3).join(" "));
    await expect(page.getByRole("option").first()).toContainText(post.title.split(" ")[0]!);
  }
  await input.fill("open source");
  await expect(page.getByRole("option").first()).toContainText(/open source/i);
  await page.keyboard.press("Enter");
  await expect(page).toHaveURL(/\/open-source$/);
});

test("j and k move through a list", async ({ page, isMobile }) => {
  test.skip(isMobile, "keyboard shortcuts are a desktop feature");
  await page.goto("/open-source");
  await page.waitForLoadState("networkidle");
  await page.locator("body").click({ position: { x: 5, y: 5 } });
  await page.keyboard.press("j");
  const first = await page.evaluate(() => document.activeElement?.getAttribute("href"));
  expect(first).toBeTruthy();
  await page.keyboard.press("j");
  const second = await page.evaluate(() => document.activeElement?.getAttribute("href"));
  expect(second).not.toBe(first);
  await page.keyboard.press("k");
  expect(await page.evaluate(() => document.activeElement?.getAttribute("href"))).toBe(first);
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
