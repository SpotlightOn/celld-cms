import { expect, test, type Page } from "@playwright/test";
import { readFile } from "node:fs/promises";
import path from "node:path";

const projectRoot = path.join(import.meta.dirname, "..");
const fixture = path.join(import.meta.dirname, "fixtures", "editor.html");

/**
 * Serves the page of the test and the assets of the project from the disk.
 *
 * The test needs no server: the route answers with the files of the repo. A
 * POST is the save of the form; the test keeps its body.
 */
async function serveProject(page: Page, posts: string[]): Promise<void> {
  await page.route("http://editor.test/**", async (route) => {
    const request = route.request();
    if (request.method() === "POST") {
      posts.push(request.postData() ?? "");
      await route.fulfill({ status: 303, headers: { location: "/admin" }, body: "" });
      return;
    }
    const { pathname } = new URL(request.url());
    const file = pathname === "/" ? fixture : path.join(projectRoot, "public", pathname);
    try {
      const body = await readFile(file);
      const contentType = file.endsWith(".css")
        ? "text/css"
        : file.endsWith(".js")
          ? "text/javascript"
          : "text/html";
      await route.fulfill({ body, contentType });
    } catch {
      await route.fulfill({ status: 404, body: "not found" });
    }
  });
}

test("the editor shows the markdown of the page", async ({ page }) => {
  const posts: string[] = [];
  await serveProject(page, posts);
  await page.goto("/");

  await expect(page.locator(".editor .bn-block-content").first()).toContainText("Hello world");
});

test("the hover of the editor follows the colors of the app", async ({ page }) => {
  const posts: string[] = [];
  await serveProject(page, posts);
  await page.goto("/");

  await page.locator(".bn-block-content").hover();
  const button = page.locator(".bn-side-menu .bn-ak-secondary").first();
  await button.hover();

  const background = await button.evaluate(
    (element) => getComputedStyle(element).backgroundColor,
  );
  // The accent of the app, not a grey.
  expect(background).toBe("rgb(36, 71, 181)");
});

test("the editor takes the text, shows its menus and saves the page", async ({ page }) => {
  const errors: string[] = [];
  const posts: string[] = [];
  page.on("pageerror", (error) => errors.push(error.message));

  await serveProject(page, posts);
  await page.goto("/");

  const block = page.locator(".bn-block-content");
  await expect(block).toBeVisible();

  // The mouse over the editor shows the side menu; the editor stays.
  await block.hover();
  await expect(page.locator(".editor .bn-container")).toBeVisible();

  // Click into the editor and write.
  await block.click();
  await page.keyboard.type("Hello");
  await expect(page.locator("#content")).toHaveValue(/Hello/);

  // "/" opens the menu of the blocks.
  await page.keyboard.press("Enter");
  await page.keyboard.type("/");
  const menu = page.locator(".bn-suggestion-menu").first();
  await expect(menu).toBeVisible();

  // "Paragraph" adds a paragraph.
  await menu.getByText("Paragraph", { exact: true }).click();
  await expect(page.locator(".editor .bn-block-content").first()).toBeVisible();

  // The form sends the markdown of the editor.
  await page.locator("#title").fill("A page");
  await page.getByRole("button", { name: "Save" }).click();
  await expect.poll(() => posts.length).toBe(1);
  expect(posts[0]).toContain("title=A+page");
  expect(posts[0]).toContain("content=Hello");

  // The editor never crashed.
  expect(errors).toEqual([]);
});
