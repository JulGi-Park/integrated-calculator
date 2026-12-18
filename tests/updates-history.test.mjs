import test from "node:test";
import assert from "node:assert/strict";
import React, { act } from "react";
import { renderToString } from "react-dom/server";
import { JSDOM } from "jsdom";
import { UpdatesHistory } from "../components/updates/UpdatesHistory.tsx";

function history(count) {
  return React.createElement(UpdatesHistory, null, Array.from({ length: count }, (_, i) =>
    React.createElement("section", { key: i },
      React.createElement("h2", { tabIndex: -1 }, `항목 ${i + 1}`))));
}

test("SSR includes every entry and leaves no-JavaScript content available", () => {
  const document = new JSDOM(renderToString(history(23))).window.document;
  assert.equal(document.querySelectorAll("section").length, 23);
  assert.equal(document.querySelectorAll('section[data-pending="true"]').length, 13);
  assert.equal(document.querySelector("[data-enhanced]").dataset.enhanced, "false");
  assert.equal(document.querySelector("button").parentElement.hidden, true);
  const small = new JSDOM(renderToString(history(4))).window.document;
  assert.equal(small.querySelectorAll("[data-pending]").length, 0);
});

test("observer and button reveal batches without duplication or loss", async () => {
  const dom = new JSDOM('<div id="root"></div>', { url: "http://localhost/" });
  const previous = Object.fromEntries(["window", "document", "navigator", "IntersectionObserver", "IS_REACT_ACT_ENVIRONMENT"].map(k => [k, Object.getOwnPropertyDescriptor(globalThis, k)]));
  let callback;
  class Observer {
    constructor(fn) { callback = fn; }
    observe() {}
    disconnect() {}
  }
  for (const [key, value] of Object.entries({ window: dom.window, document: dom.window.document, navigator: dom.window.navigator, IntersectionObserver: Observer, IS_REACT_ACT_ENVIRONMENT: true })) {
    Object.defineProperty(globalThis, key, { configurable: true, writable: true, value });
  }
  dom.window.IntersectionObserver = Observer;
  const { createRoot } = await import("react-dom/client");
  const root = createRoot(document.getElementById("root"));
  try {
    await act(() => root.render(history(23)));
    const pending = () => document.querySelectorAll('section[data-pending="true"]').length;
    assert.equal(pending(), 13);
    const first = callback;
    await act(() => { first([{ isIntersecting: true }]); first([{ isIntersecting: true }]); });
    assert.equal(pending(), 3);
    await act(() => document.querySelector("button").click());
    assert.equal(pending(), 0);
    assert.equal(document.querySelectorAll("section").length, 23);
    assert.equal(document.activeElement.textContent, "항목 21");
    assert.match(document.querySelector('[role="status"]').textContent, /모든 변경 이력/);
    assert.equal(document.querySelector("button"), null);
  } finally {
    await act(() => root.unmount());
    dom.window.close();
    for (const [key, descriptor] of Object.entries(previous)) {
      if (descriptor) Object.defineProperty(globalThis, key, descriptor);
      else delete globalThis[key];
    }
  }
});