import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { createRequire } from "node:module";
import ts from "typescript";
import type { Issue, Status, Transport } from "./api.ts";
import { demoTransport } from "./fixture.ts";

// Execute the real component's effect body with a hook harness, without a DOM.
// This tests effect logic, not React's scheduling or browser rendering.
const require = createRequire(import.meta.url);
const source = readFileSync(new URL("effect-version.tsx", import.meta.url), "utf8");
const compiled = ts.transpileModule(source, {
  compilerOptions: { module: ts.ModuleKind.CommonJS, jsx: ts.JsxEmit.ReactJSX },
}).outputText;
let effect!: () => () => void;
let dependencies: unknown[] = [];
let slot = 0;
const state: unknown[] = [];
const requests: {
  projectId: number; status: Status; signal: AbortSignal;
  resolve: (data: Issue[]) => void; reject: (error: Error) => void;
}[] = [];
const exports: { IssuesWithEffect?: (props: { projectId: number; status: Status }) => unknown } = {};
new Function("require", "exports", compiled)((name: string) => {
  if (name === "react") return {
    useState: (initial: unknown) => {
      const index = slot++;
      if (!(index in state)) state[index] = initial;
      return [state[index], (value: unknown) => { state[index] = value; }];
    },
    useEffect: (callback: typeof effect, deps: unknown[]) => { effect = callback; dependencies = deps; },
  };
  if (name === "./fixture.ts") return { demoTransport };
  if (name === "./api.ts") return {
    getIssues: (projectId: number, status: Status, signal: AbortSignal, transport: Transport) => {
      assert.equal(transport, demoTransport);
      // Deliberately ignore abort here: even a non-cooperative request must not overwrite newer data.
      return new Promise<Issue[]>((resolve, reject) => {
        requests.push({ projectId, status, signal, resolve, reject });
      });
    },
  };
  return require(name);
}, exports);

function mount(projectId: number, status: Status) {
  slot = 0;
  exports.IssuesWithEffect!({ projectId, status });
  assert.deepEqual(dependencies, [projectId, status]);
  return effect();
}
const flush = () => new Promise<void>((resolve) => setImmediate(resolve));
const leaveOpen = mount(7, "open");
assert.equal(state[2], true);
leaveOpen();
assert.equal(requests[0]!.signal.aborted, true);
const leaveClosed = mount(7, "closed");
const latest: Issue[] = [{ id: 2, title: "Write docs", status: "closed" }];
requests[1]!.resolve(latest);
await flush();
assert.deepEqual(state, [latest, null, false]);
requests[0]!.resolve([{ id: 1, title: "Old open result", status: "open" }]);
await flush();
assert.deepEqual(state, [latest, null, false]);
leaveClosed();

const leaveFailed = mount(8, "open");
requests[2]!.reject(new Error("HTTP 503"));
await flush();
assert.equal(String(state[1]), "Error: HTTP 503");
assert.equal(state[2], false);
leaveFailed();
const leaveAborted = mount(7, "open");
requests[3]!.reject(new DOMException("Aborted", "AbortError"));
await flush();
assert.equal(state[1], null);
leaveAborted();
console.log("Effect logic checks passed: cleanup aborts; slow old responses cannot replace new data; HTTP errors are stored; AbortError is ignored (hook harness, no DOM).");
