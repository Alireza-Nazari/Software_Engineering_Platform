// Execute the MDX examples with real React DOM and a simulated browser document.
// No browser process, network requests, render timings, or generated files are used.
import assert from "node:assert/strict";
import { createRequire } from "node:module";
import vm from "node:vm";
import { Window } from "happy-dom";
import { transform } from "sucrase";

export async function verifyReact(lesson: string, check: (actual: string, expected: string, label: string) => void) {
  const examples = [...lesson.matchAll(/```tsx[^\n]*\n([\s\S]*?)\n```/g)].map(match => match[1]);
  assert.equal(examples.length, 3, "Every TSX block needs an interaction scenario");
  const outputs = [...lesson.matchAll(/```output\n([\s\S]*?)\n```/g)].map(match => match[1]);
  const window = new Window();
  const globals = { window, document: window.document, navigator: window.navigator, IS_REACT_ACT_ENVIRONMENT: true };
  const saved = new Map(Object.keys(globals).map(key => [key, Object.getOwnPropertyDescriptor(globalThis, key)]));
  for (const [key, value] of Object.entries(globals)) {
    Object.defineProperty(globalThis, key, { configurable: true, writable: true, value });
  }
  const require = createRequire(import.meta.url);
  // React DOM must load after document is available so input events are detected.
  const React = require("react") as typeof import("react");
  const client = require("react-dom/client") as typeof import("react-dom/client");
  let root: import("react-dom/client").Root | undefined;
  const errors: string[] = [];
  const values: unknown[] = [];
  const callbacks: unknown[] = [];
  let childRenders = 0;
  const observedReact = {
    ...React,
    useMemo(calculate: () => unknown, dependencies: unknown[]) {
      const value = React.useMemo(calculate, dependencies);
      values.push(value);
      return value;
    },
    useCallback(callback: (...args: any[]) => unknown, dependencies: unknown[]) {
      const value = React.useCallback(callback, dependencies);
      callbacks.push(value);
      return value;
    },
    memo(component: import("react").ComponentType<any>) {
      return React.memo(function ObservedChild(props: any) {
        childRenders++;
        return React.createElement(component, props);
      });
    },
  };
  const mount = async (source: string) => {
    if (root) await React.act(() => root!.unmount());
    root = undefined;
    window.document.body.innerHTML = '<div id="root"></div>';
    values.length = 0;
    callbacks.length = 0;
    childRenders = 0;
    const code = transform(source, { transforms: ["typescript", "jsx", "imports"], production: true }).code;
    await React.act(() => {
      vm.runInNewContext(code, {
        document: window.document,
        exports: {},
        require(name: string) {
          if (name === "react") return observedReact;
          if (name === "react-dom/client") return {
            ...client,
            createRoot(container: Element) {
              root = client.createRoot(container, { onUncaughtError: error => errors.push(String(error)) });
              return root;
            },
          };
          throw new Error(`Unexpected example import: ${name}`);
        },
      }, { timeout: 1000 });
    });
    assert.ok(root, "Example must mount a root");
    assert.deepEqual(errors, [], "React must not report an uncaught render error");
  };
  const click = async (label: string) => {
    const button = [...window.document.querySelectorAll("button")].find(node => node.textContent === label);
    assert.ok(button, `Missing button: ${label}`);
    await React.act(() => button.click());
  };
  const search = async (query: string) => {
    const input = window.document.querySelector("input");
    assert.ok(input, "Missing search input");
    await React.act(() => {
      // Bypass React's value tracker, as a user edit does, then dispatch a real DOM event.
      Object.getOwnPropertyDescriptor(window.HTMLInputElement.prototype, "value")!.set!.call(input, query);
      input.dispatchEvent(new window.Event("input", { bubbles: true }));
    });
  };
  const displayed = () => `${window.document.querySelector("p")!.textContent} | ${window.document.querySelector("output")!.textContent}`;
  const rows = () => [...window.document.querySelectorAll("li button")].map(button => button.textContent);
  const roomTrace = async (source: string) => {
    await mount(source);
    const trace = [`initial: ${displayed()}`];
    await click("Switch room");
    trace.push(`switch room: ${displayed()}`);
    await click("Select Ada");
    trace.push(`select Ada: ${displayed()}`);
    return trace.join("\n");
  };
  try {
    await mount(examples[0]);
    const filterTrace = [`initial: ${displayed()}`];
    const firstResult = values.at(-1);
    await click("Toggle help");
    filterTrace.push(`toggle help: ${displayed()}`);
    assert.equal(values.at(-1), firstResult, "Help must preserve the filtered array in this run");
    await search("lin");
    filterTrace.push(`search lin: ${displayed()}`);
    assert.notEqual(values.at(-1), firstResult, "A changed query needs a fresh calculation");
    check(filterTrace.join("\n"), outputs[2], "filtered names");
    await search("missing");
    assert.equal(displayed(), "Help open | No matches");
    await search("ADA");
    assert.equal(displayed(), "Help open | Ada", "Search must ignore case");

    check(await roomTrace(examples[1]), outputs[3], "stale callback");
    const repaired = examples[1].replace("}, []); // BUG: the function reads room.", "}, [room]);");
    assert.notEqual(repaired, examples[1], "The repair must change the dependency list");
    check(await roomTrace(repaired), outputs[4], "repaired callback");
    const inline = examples[1].replace("const select = useCallback(() => {", "const select = () => {")
      .replace("}, []); // BUG: the function reads room.", "};");
    assert.equal(await roomTrace(inline), outputs[4], "The documented inline-function alternative must also work");

    await mount(examples[2]);
    const pickerTrace = [`initial: ${displayed()}`];
    const firstNames = values.at(-1);
    const firstCallback = callbacks.at(-1);
    assert.deepEqual(rows(), ["Ada", "Maya"]);
    assert.equal(childRenders, 1);
    await click("Toggle help");
    pickerTrace.push(`toggle help: ${displayed()}`);
    assert.equal(values.at(-1), firstNames);
    assert.equal(callbacks.at(-1), firstCallback);
    assert.equal(childRenders, 1, "The memoized child skips this help update");
    await click("Ada");
    pickerTrace.push(`pick Ada: ${displayed()}`);
    assert.equal(callbacks.at(-1), firstCallback, "The updater removes the picks dependency");
    assert.equal(childRenders, 1);
    await click("Switch room");
    assert.notEqual(callbacks.at(-1), firstCallback, "Changing room replaces the callback");
    assert.equal(values.at(-1), firstNames);
    assert.equal(childRenders, 2);
    await click("Maya");
    pickerTrace.push(`switch room, pick Maya: ${displayed()}`);
    check(pickerTrace.join("\n"), outputs[5], "guest picker");
    await click("Maya");
    assert.equal(displayed(), "Help open | Ada in music; Maya in art; Maya in art");
    await search("lin");
    assert.deepEqual(rows(), ["Lin"]);
    await click("Lin");
    assert.equal(displayed(), "Help open | Ada in music; Maya in art; Maya in art; Lin in art");

    // Exercise 5's prediction and both suggested repairs, using the real picker.
    const readPicks = examples[2].replace(
      "setPicks(previous => previous.concat(`${name} in ${room}`));",
      'setPicks(picks.concat(name + " in " + room));',
    );
    assert.notEqual(readPicks, examples[2]);
    for (const [source, expected] of [
      [readPicks, "Help closed | Maya in music"],
      [readPicks.replace("}, [room]);", "}, [picks, room]);"), "Help closed | Ada in music; Maya in music"],
      [examples[2], "Help closed | Ada in music; Maya in music"],
    ]) {
      await mount(source);
      await click("Ada");
      await click("Maya");
      assert.equal(displayed(), expected, "Exercise 5 behavior");
    }
    // A direct filter is the small-list alternative described in the laboratory.
    const directFilter = examples[0].replace(
      /useMemo\(\s*\(\) => (names\.filter\([^\n]+\)),\s*\[query\],\s*\)/,
      "$1",
    );
    assert.notEqual(directFilter, examples[0]);
    await mount(directFilter);
    await search("lin");
    assert.equal(displayed(), "Help closed | Lin");
    assert.deepEqual(errors, []);
    return "4 React transcripts and interaction checks pass.";
  } finally {
    if (root) await React.act(() => root!.unmount());
    await window.happyDOM.close();
    for (const [key, descriptor] of saved) {
      if (descriptor) Object.defineProperty(globalThis, key, descriptor);
      else Reflect.deleteProperty(globalThis, key);
    }
  }
}
