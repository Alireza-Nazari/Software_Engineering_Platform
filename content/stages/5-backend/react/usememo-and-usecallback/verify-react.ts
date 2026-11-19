// Execute the MDX examples with real React DOM and a simulated browser document.
// No browser process, network requests, render timings, or generated files are used.
import assert from "node:assert/strict";
import { createRequire } from "node:module";
import vm from "node:vm";
import { Window } from "happy-dom";
import { transform } from "sucrase";

export async function verifyReact(lesson: string, check: (actual: string, expected: string, label: string) => void) {
  // Only complete app fences are runnable; Stepper display fences are excluded.
  const appPattern = /```tsx title="src\/main\.tsx — ([^"\n]+)"\n([\s\S]*?)\n```\s*```output\n([\s\S]*?)\n```/g;
  const apps = new Map([...lesson.matchAll(appPattern)].map(match => [match[1], { source: match[2], output: match[3] }]));
  assert.equal(apps.size, 4, "Every full app needs a unique interaction scenario");
  assert.equal([...lesson.matchAll(/```tsx title="src\/main\.tsx/g)].length, apps.size, "Each full app needs its own following output");
  const example = (title: string) => {
    const app = apps.get(title);
    assert.ok(app, `Missing app: ${title}`);
    return app;
  };
  const filtered = example("filtered names");
  const stale = example("stale callback");
  const picker = example("guest picker");
  const localHelp = example("help panel owns its state");
  const repairedOutput = lesson.match(/The repaired program produces:\s*```output\n([\s\S]*?)\n```/)?.[1];
  assert.ok(repairedOutput, "The repaired callback needs its own transcript");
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
    // Instrument the plain GuestList in place, without memoizing it or changing its props.
    if (source.includes("function GuestList(") && !source.includes("memo(function GuestList(")) {
      const observed = source.replace(/(function GuestList\([^\n]+\) \{)/, "$1\n  observeGuestListRender();");
      assert.notEqual(observed, source, "Plain GuestList must be instrumented");
      source = observed;
    }
    const code = transform(source, { transforms: ["typescript", "jsx", "imports"], production: true }).code;
    await React.act(() => {
      vm.runInNewContext(code, {
        document: window.document,
        observeGuestListRender() { childRenders++; },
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
    await mount(filtered.source);
    const filterTrace = [`initial: ${displayed()}`];
    const firstResult = values.at(-1);
    await click("Toggle help");
    filterTrace.push(`toggle help: ${displayed()}`);
    assert.equal(values.at(-1), firstResult, "Help must preserve the filtered array in this run");
    await search("lin");
    filterTrace.push(`search lin: ${displayed()}`);
    assert.notEqual(values.at(-1), firstResult, "A changed query needs a fresh calculation");
    check(filterTrace.join("\n"), filtered.output, "filtered names");
    await search("missing");
    assert.equal(displayed(), "Help open | No matches");
    await search("ADA");
    assert.equal(displayed(), "Help open | Ada", "Search must ignore case");

    check(await roomTrace(stale.source), stale.output, "stale callback");
    const repaired = stale.source.replace("}, []); // BUG: the function reads room.", "}, [room]);");
    assert.notEqual(repaired, stale.source, "The repair must change the dependency list");
    check(await roomTrace(repaired), repairedOutput, "repaired callback");
    const inline = stale.source.replace("const select = useCallback(() => {", "const select = () => {")
      .replace("}, []); // BUG: the function reads room.", "};");
    assert.equal(await roomTrace(inline), repairedOutput, "The documented inline-function alternative must also work");

    await mount(picker.source);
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
    check(pickerTrace.join("\n"), picker.output, "guest picker");
    await click("Maya");
    assert.equal(displayed(), "Help open | Ada in music; Maya in art; Maya in art");
    await search("lin");
    assert.deepEqual(rows(), ["Lin"]);
    await click("Lin");
    assert.equal(displayed(), "Help open | Ada in music; Maya in art; Maya in art; Lin in art");

    await mount(localHelp.source);
    assert.deepEqual(values, [], "The local-state alternative needs no useMemo");
    assert.deepEqual(callbacks, [], "The local-state alternative needs no useCallback");
    assert.deepEqual(rows(), ["Ada", "Maya"]);
    assert.equal(childRenders, 1, "The ordinary GuestList initially renders once");
    const helpTrace = [`initial: ${displayed()}`];
    await click("Toggle help");
    helpTrace.push(`toggle help: ${displayed()}`);
    assert.equal(childRenders, 1, "Local help state must not rerender the ordinary GuestList");
    await click("Toggle help");
    assert.equal(displayed(), "Help closed | No picks");
    assert.equal(childRenders, 1, "Closing help must also leave GuestList untouched");
    await click("Toggle help");
    assert.equal(childRenders, 1);
    await click("Ada");
    helpTrace.push(`pick Ada: ${displayed()}`);
    assert.equal(childRenders, 2, "A parent selection update must rerender the ordinary GuestList");
    await click("Switch room");
    assert.equal(childRenders, 3);
    await click("Maya");
    helpTrace.push(`switch room, pick Maya: ${displayed()}`);
    assert.equal(childRenders, 4);
    check(helpTrace.join("\n"), localHelp.output, "help panel owns its state");
    await click("Maya");
    assert.equal(displayed(), "Help open | Ada in music; Maya in art; Maya in art");
    await search("lin");
    assert.deepEqual(rows(), ["Lin"]);
    await click("Lin");
    assert.equal(displayed(), "Help open | Ada in music; Maya in art; Maya in art; Lin in art");
    await search("missing");
    assert.deepEqual(rows(), []);
    await search("ADA");
    assert.deepEqual(rows(), ["Ada"]);

    // Exercise 5's prediction and both suggested repairs, using the real picker.
    const readPicks = picker.source.replace(
      "setPicks(previous => previous.concat(`${name} in ${room}`));",
      'setPicks(picks.concat(name + " in " + room));',
    );
    assert.notEqual(readPicks, picker.source);
    for (const [source, expected] of [
      [readPicks, "Help closed | Maya in music"],
      [readPicks.replace("}, [room]);", "}, [picks, room]);"), "Help closed | Ada in music; Maya in music"],
      [picker.source, "Help closed | Ada in music; Maya in music"],
    ]) {
      await mount(source);
      await click("Ada");
      await click("Maya");
      assert.equal(displayed(), expected, "Exercise 5 behavior");
    }
    // A direct filter is the small-list alternative described in the laboratory.
    const directFilter = filtered.source.replace(
      /useMemo\(\s*\(\) => (names\.filter\([^\n]+\)),\s*\[query\],\s*\)/,
      "$1",
    );
    assert.notEqual(directFilter, filtered.source);
    await mount(directFilter);
    await search("lin");
    assert.equal(displayed(), "Help closed | Lin");
    assert.deepEqual(errors, []);
    return "5 React transcripts and interaction checks pass.";
  } finally {
    if (root) await React.act(() => root!.unmount());
    await window.happyDOM.close();
    for (const [key, descriptor] of saved) {
      if (descriptor) Object.defineProperty(globalThis, key, descriptor);
      else Reflect.deleteProperty(globalThis, key);
    }
  }
}
