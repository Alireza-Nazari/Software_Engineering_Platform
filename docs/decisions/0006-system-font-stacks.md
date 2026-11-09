# ADR-0006: High-quality system font stacks instead of bundled web fonts

- Status: accepted (revisit when dependencies can be added)
- Context: SPEC Part 14 asks for self-hosted fonts. No `@fontsource/*` package is installed and dependency installs are frozen during the parallel phase.
- Decision: `--font-ui` = system UI stack (SF Pro, Segoe UI Variable, Roboto …), `--font-serif` = Iowan Old Style / Charter / Source Serif, `--font-code` = SF Mono / JetBrains Mono / Cascadia Code / Menlo. Nothing is fetched, so the offline guarantee holds.
- Consequences: typography differs slightly per OS. Follow-up (integration note): add `@fontsource-variable/inter`, `@fontsource/source-serif-4` and `@fontsource-variable/jetbrains-mono` (OFL) and prepend them to the stacks.
