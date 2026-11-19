// Run outside a sandbox that blocks Chrome. No server, network, or API is used.
// Checks the actual React interaction in both key modes; also parses and renders
// every Mermaid diagram. This does not replace visual review of the full lesson.
// --bundle-only checks source preparation without launching a browser.
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { rolldown } from "rolldown";
import { transform } from "sucrase";
import { chromium, expect } from "@playwright/test";

const source = readFileSync(new URL("index.mdx", import.meta.url), "utf8");
const board = source.match(/```tsx title="work-board.tsx"\n([\s\S]*?)\n```/)?.[1];
assert.ok(board, "Work-board example must exist");
const diagrams = Array.from(source.matchAll(/^```mermaid[^\n]*\n([\s\S]*?)^```/gm), match => match[1]);
const client = board
  .replace('import { renderToStaticMarkup } from "react-dom/server";', "")
  .replace("export default function App()", "function App()")
  .replace("console.log(renderToStaticMarkup(<App />));", "");

async function bundle(code: string): Promise<string> {
  const build = await rolldown({
    input: "virtual:lesson-check",
    platform: "browser",
    transform: { define: { "process.env.NODE_ENV": '"development"' } },
    plugins: [{
      name: "lesson-check",
      resolveId(id) { if (id === "virtual:lesson-check") return id; },
      load(id) {
        if (id === "virtual:lesson-check") return transform(code, {
          transforms: ["typescript", "jsx"], jsxRuntime: "automatic",
        }).code;
      },
    }],
    logLevel: "silent",
  });
  try {
    const result = await build.generate({ format: "iife", codeSplitting: false });
    const chunk = result.output.find(output => output.type === "chunk");
    assert.ok(chunk);
    // Parse the complete generated JavaScript without evaluating browser APIs.
    new Function(chunk.code);
    return chunk.code;
  } finally {
    await build.close();
  }
}

const mount = '\nimport { createRoot } from "react-dom/client";\ncreateRoot(document.getElementById("root")).render(<App />);';
const stable = await bundle(client + mount);
const index = await bundle(client.replace(
  "tasks.map(task => <TaskRow key={task.id}",
  "tasks.map((task, index) => <TaskRow key={index}",
) + mount);
const diagramBundle = await bundle(`
  import mermaid from "mermaid";
  window.drawDiagrams = async (theme) => {
    mermaid.initialize({ startOnLoad: false, theme });
    for (const [index, code] of ${JSON.stringify(diagrams)}.entries()) {
      await mermaid.parse(code);
      const { svg } = await mermaid.render("diagram-" + index, code);
      const box = document.createElement("div");
      box.innerHTML = svg;
      document.body.append(box);
    }
  };
`);

if (process.argv.includes("--bundle-only")) {
  console.log("Stable-key, index-key, and diagram browser bundles compile");
} else {
  const browser = await chromium.launch({ channel: "chrome", headless: true });
  try {
    for (const width of [390, 1440]) {
      for (const colorScheme of ["light", "dark"] as const) {
        const page = await browser.newPage({ viewport: { width, height: 1000 }, colorScheme });
        const errors: string[] = [];
        page.on("pageerror", error => errors.push(error.message));
        page.on("console", message => { if (message.type() === "error") errors.push(message.text()); });
        for (const [mode, script] of [["stable", stable], ["index", index]] as const) {
          await page.goto("about:blank");
          await page.setContent('<div id="root"></div>');
          await page.addScriptTag({ content: script });
          await page.getByRole("button", { name: "Write tests: 0", exact: true }).click();
          await page.getByRole("button", { name: "Write tests: 1", exact: true }).click();
          await page.getByRole("button", { name: "Reverse", exact: true }).click();
          const expected = mode === "stable"
            ? ["Review patch: 0", "Write tests: 2"]
            : ["Review patch: 2", "Write tests: 0"];
          await expect(page.locator("li")).toHaveText(expected);
          console.log(`${width}px ${colorScheme} ${mode}: ${expected.join(" | ")}`);
        }
        await page.goto("about:blank");
        await page.setContent("<!doctype html><body></body>");
        await page.addScriptTag({ content: diagramBundle });
        await page.evaluate(async theme => {
          const host = window as unknown as { drawDiagrams: (theme: string) => Promise<void> };
          await host.drawDiagrams(theme);
        }, colorScheme === "dark" ? "dark" : "default");
        assert.equal(await page.locator("svg").count(), diagrams.length);
        assert.deepEqual(errors, []);
        await page.close();
      }
    }
    console.log(`${diagrams.length} diagrams render in each viewport and theme`);
  } finally {
    await browser.close();
  }
}
