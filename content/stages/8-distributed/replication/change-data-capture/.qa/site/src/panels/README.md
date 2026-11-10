# Panels

Cross-team UI contributions to pages owned by another team. One file per panel:
`src/panels/<surface>/NN-<team>-<name>.astro` (NN orders panels). Surfaces and props:
`src/contracts/panels.ts`. Rendered by `src/components/shell/PanelSurface.astro`.
