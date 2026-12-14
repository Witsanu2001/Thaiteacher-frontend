import assert from "node:assert/strict";
import { createServer } from "vite";
import { chromium } from "@playwright/test";
const server = await createServer({ server: { host: "127.0.0.1", port: 0, strictPort: true } });
await server.listen();
let browser;
try {
  browser = await chromium.launch({ channel: "chromium", headless: true });
  const page = await browser.newPage({ viewport: { width: 768, height: 1024 } });
  let mode = "manual", canManage = true, writes = 0;
  const errors = [];
  page.on("pageerror", error => errors.push(error.message));
  await page.route("**/api/v1/schools/finance/report-settings", async route => {
    if (route.request().method() === "PUT") {
      assert.equal(route.request().headers().authorization, "Bearer fixture-token");
      assert.equal(route.request().postDataJSON().mode, "automatic");
      mode = "automatic"; writes++;
    }
    await route.fulfill({ json: { mode, canManage, enabledFrom: "2026-12-01" } });
  });
  const url = `${server.resolvedUrls.local[0]}scripts/fixtures/daily-report-settings.html`;
  await page.goto(url);
  const manual = page.getByRole("radio", { name: /^เพิ่มวันเอง/ });
  const automatic = page.getByRole("radio", { name: /^เพิ่มวันอัตโนมัติ/ });
  await manual.waitFor();
  await page.waitForFunction(() => !document.querySelector('input[type="radio"]').disabled);
  assert.equal(await manual.isChecked(), true);
  const save = page.getByRole("button", { name: "บันทึกการตั้งค่า", exact: true });
  assert.equal(await save.isDisabled(), true);
  await automatic.check();
  assert.equal(writes, 0, "selecting must not save without confirmation");
  await save.click();
  await page.getByRole("status").filter({ hasText: "บันทึกการตั้งค่าการเพิ่มวันแล้ว" }).waitFor();
  assert.equal(writes, 1);
  assert.equal(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth), true, "tablet settings must fit the screen");
  await page.setViewportSize({ width: 390, height: 844 });
  assert.equal(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth), true, "mobile settings must fit the screen");
  await page.reload();
  await page.waitForFunction(() => document.querySelector('input[value="automatic"]').checked);
  assert.equal(writes, 1, "loading must not write settings");
  await page.goto(`${url}?readonly`);
  await page.getByText("แพ็กเกจหมดอายุ ดูการตั้งค่าได้อย่างเดียว").waitFor();
  assert.equal(await automatic.isDisabled(), true);
  canManage = false;
  await page.goto(url);
  await page.getByText("ให้บัญชีหลักของโรงเรียนเปลี่ยนการตั้งค่านี้").waitFor();
  assert.equal(await manual.isDisabled(), true);
  assert.equal(writes, 1);
  assert.deepEqual(errors, []);
  console.log("PASS: choose explicitly, save once, reload, expired/member read-only at tablet width");
} finally { await browser?.close(); await server.close(); }
