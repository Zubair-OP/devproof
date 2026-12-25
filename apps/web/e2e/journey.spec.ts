import { expect, test, type Page } from "@playwright/test";
import { SUPABASE } from "../playwright.config";

const CONTENT = `## Add the numbers

One line of code is enough.

\`\`\`js run name=sum
console.log("The sum is", [1, 2, 3].reduce((a, b) => a + b));
\`\`\`
`;

/** Everything the browser blocked because of our Content Security Policy. */
function watchPolicy(page: Page): string[] {
  const blocked: string[] = [];
  page.on("console", (message) => {
    if (message.text().includes("Content Security Policy")) blocked.push(message.text());
  });
  return blocked;
}

const noSideScroll = (page: Page) =>
  page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth);

test("signup, write, publish, run code, comment", async ({ page, browser, request }) => {
  const blocked = watchPolicy(page);
  const email = `sana-${Date.now()}@devproof.test`;

  await test.step("signup", async () => {
    await page.goto("/signup");
    await page.getByLabel("Name").fill("Sana Malik");
    await page.getByLabel("Email").fill(email);
    await page.getByLabel("Password").fill("only-for-this-test");
    await page.getByRole("button", { name: "Create account" }).click();
    await expect(page.getByText("Check your email")).toBeVisible();

    const answer = await request.get(`${SUPABASE}/test/link-token`, { params: { email } });
    const { token } = await answer.json();
    await page.goto(`/auth/confirm?type=email&token_hash=${token}`);
    await expect(page).toHaveURL(/\/settings/);
    await expect(page.getByLabel("Name", { exact: true })).toHaveValue("Sana Malik");
  });

  await test.step("write", async () => {
    await page.getByRole("banner").getByRole("button", { name: "Start writing" }).click();
    await page.getByRole("button", { name: "New post" }).click();
    await expect(page).toHaveURL(/\/editor\/.+/);
    await page.getByRole("textbox", { name: "Title" }).fill("Add numbers in one line");
    await page.getByRole("textbox", { name: "Post in Markdown" }).fill(CONTENT);
  });

  await test.step("publish", async () => {
    await page.getByRole("button", { name: "Publish", exact: true }).click();
    await page.getByLabel("Tags").fill("node");
    await page.getByRole("button", { name: "Publish post" }).click();
    await expect(page.getByText("Your post is published.")).toBeVisible();
  });

  await test.step("run code", async () => {
    await page.goto("/posts/add-numbers-in-one-line");
    await expect(page.getByRole("heading", { level: 1 })).toHaveText("Add numbers in one line");
    await page.getByRole("button", { name: "Run sum" }).click();
    await expect(page.getByText("The sum is 6")).toBeVisible({ timeout: 45_000 });
  });

  await test.step("comment", async () => {
    await page.getByRole("textbox", { name: /comment/i }).fill("This worked for me.");
    await page
      .getByRole("button", { name: /comment/i })
      .first()
      .click();
    await expect(page.getByText("This worked for me.")).toBeVisible();
    await page.reload();
    await expect(page.getByText("This worked for me.")).toBeVisible();
  });

  await test.step("a visitor sees a change at once", async () => {
    const visitor = await browser.newPage();
    await visitor.goto("/");
    await expect(visitor.getByRole("link", { name: "Add numbers in one line" })).toBeVisible();

    await page.goto("/editor");
    await page.getByRole("link", { name: "Add numbers in one line", exact: true }).click();
    await page.getByRole("textbox", { name: "Title" }).fill("Add numbers, version two");
    await page.getByRole("button", { name: "Publish", exact: true }).click();
    await page.getByRole("button", { name: "Publish changes" }).click();
    await expect(page.getByText("Your post is published.")).toBeVisible();

    // The website keeps pages for 60 seconds, so this only works when the API clears them.
    await visitor.reload();
    await expect(visitor.getByRole("link", { name: "Add numbers, version two" })).toBeVisible();
    await visitor.goto("/posts/add-numbers-in-one-line");
    await expect(visitor.getByRole("heading", { level: 1 })).toHaveText("Add numbers, version two");
    await visitor.close();
  });

  expect(blocked).toEqual([]);
});

test("pages fit on a phone, a tablet and a laptop", async ({ page }) => {
  for (const width of [360, 768, 1280]) {
    await page.setViewportSize({ width, height: 800 });
    for (const path of ["/", "/search?q=numbers", "/login", "/signup", "/no-such-page"]) {
      await page.goto(path);
      await expect(page.getByRole("heading", { level: 1 }).first()).toBeAttached();
      expect(await noSideScroll(page), `${path} at ${width}px`).toBe(true);
    }
  }
});

test("too many searches show a clear message", async ({ page, request }) => {
  await Promise.all(Array.from({ length: 70 }, () => request.get("/search?q=node")));
  await page.goto("/search?q=node");
  await expect(page.getByText("Too many searches")).toBeVisible();
  await expect(page.getByText(/Try again in \d+ second/)).toBeVisible();
});

test("the browser blocks scripts and frames from other sites", async ({ page }) => {
  await page.goto("/");
  const rules = await page.evaluate(
    () =>
      new Promise<string[]>((resolve) => {
        const found: string[] = [];
        document.addEventListener("securitypolicyviolation", ({ effectiveDirective }) => {
          found.push(effectiveDirective);
          if (found.length === 2) resolve(found.sort());
        });
        const script = document.createElement("script");
        script.src = "https://evil.test/steal.js";
        const frame = document.createElement("iframe");
        frame.src = "https://evil.test/";
        document.body.append(script, frame);
      }),
  );
  expect(rules).toEqual(["frame-src", "script-src-elem"]);
});
