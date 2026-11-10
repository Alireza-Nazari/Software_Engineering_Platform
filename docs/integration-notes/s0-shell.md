# Integration notes: s0-shell

Files touched: only `content/stages/0-environment/shell/**`, `content/stages/0-environment/stage.mdx`,
`docs/progress/s0-shell.md` and this file. No shared files were edited.

1. **Stage overview is not rendered yet.** `content/stages/0-environment/stage.mdx` validates against
   `stageOverviewSchema`, but no page reads the `stages` collection today
   (`src/pages/learn/[stage]/index.astro`, owner: home). Suggested: render the entry's body above
   the module list on the stage page.

2. **Linter forbids the word TODO even as subject matter.** `scripts/lib/content-lint.mjs` flags
   `TODO`/`FIXME`/`XXX` anywhere in prose and code of complete lessons. The searching lesson had to
   use `HACK` comments as its example marker. Suggested (foundation): ignore these words inside
   inline code spans and fenced blocks whose meta contains `nocheck` or `example`, or allow an
   explicit front-matter opt-out.

3. **Dev server in a worktree with a symlinked `node_modules`** cannot hydrate islands
   (`403` on `/@fs/.../node_modules/@astrojs/react/dist/client.js`): Vite's `server.fs.allow` does not
   include the real path of the symlink target. Static pages and Mermaid render; islands do not.
   Suggested (foundation, `astro.config.mjs`): add the resolved `node_modules` path to
   `vite.server.fs.allow`, or document that worktrees need a real install.

4. **Console blocks.** Lessons use ` ```console ` fences with `$ ` prompts for real shell sessions.
   Shiki renders them as `console` (shellsession). If the code-block chrome should label them
   "Terminal", add `console: 'Terminal'` to `LANG_LABELS` in `src/lib/markdown/shiki-code-chrome.mjs`.
