# ADR-0013: Page-weight budget for ~700 lesson pages

- Status: accepted
- Context: the offline bundle must stay under 50 MB excluding runtimes; every byte in the shell is multiplied by ~800 pages.
- Decisions: icons in Astro markup use an SVG sprite (`/icons.svg`, `<use>`), not inline SVG; the sidebar renders all stages but only the modules of the current stage and the lessons of the current module (the full tree lives on `/curriculum/`); quick links are a JSON file. A not-yet-written lesson page is about 43 KB of HTML.
