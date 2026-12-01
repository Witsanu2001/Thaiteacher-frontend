import { test } from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import ts from "typescript";
const source = fs.readFileSync(new URL("../src/shared/funtion/toastStore.ts", import.meta.url), "utf8");
const js = ts.transpileModule(source, { compilerOptions: { target: ts.ScriptTarget.ES2022, module: ts.ModuleKind.ESNext } }).outputText;
const { createToastStore, TOAST_VISIBLE_MS, TOAST_ANIMATION_MS } = await import("data:text/javascript;base64," + Buffer.from(js).toString("base64"));

test("toast stays visible for five seconds after entry then leaves before removal", t => {
  t.mock.timers.enable({ apis: ["setTimeout"] });
  const store = createToastStore();
  store.push("success", "saved");
  t.mock.timers.tick(TOAST_ANIMATION_MS + TOAST_VISIBLE_MS - 1);
  assert.equal(store.snapshot()[0].leaving, false);
  t.mock.timers.tick(1);
  assert.equal(store.snapshot()[0].leaving, true);
  t.mock.timers.tick(TOAST_ANIMATION_MS);
  assert.equal(store.snapshot().length, 0);
});
test("duplicate feedback is deduplicated and the stack is bounded", t => {
  t.mock.timers.enable({ apis: ["setTimeout"] });
  const store = createToastStore();
  const first = store.push("error", "failed");
  assert.equal(store.push("error", "failed"), first);
  store.push("success", "saved"); store.push("info", "new message"); store.push("error", "another error");
  assert.equal(store.snapshot().length, 3);
  assert.ok(store.snapshot().every(item => item.id !== first));
  t.mock.timers.tick(TOAST_ANIMATION_MS + TOAST_VISIBLE_MS);
  t.mock.timers.tick(TOAST_ANIMATION_MS);
  assert.equal(store.snapshot().length, 0);
});
test("manual dismissal preserves exit animation and cancels the old timer", t => {
  t.mock.timers.enable({ apis: ["setTimeout"] });
  const store = createToastStore();
  const id = store.push("info", "message");
  store.dismiss(id);
  assert.equal(store.snapshot()[0].leaving, true);
  t.mock.timers.tick(TOAST_ANIMATION_MS);
  assert.equal(store.snapshot().length, 0);
  t.mock.timers.tick(6000);
  assert.equal(store.snapshot().length, 0);
  assert.equal(store.push("info", "  "), undefined);
});
