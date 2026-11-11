import { n as __name } from "./chunk-Y2CYZVJY-BWuzNknT.js";
import { q as select } from "./d3-BjRZPAw6.js";
// ../../../node_modules/mermaid/dist/chunks/mermaid.core/chunk-XXDRQBXY.mjs
var getDiagramElement = /* @__PURE__ */ __name((id, securityLevel) => {
	let sandboxElement;
	if (securityLevel === "sandbox") sandboxElement = select("#i" + id);
	return (securityLevel === "sandbox" ? select(sandboxElement.nodes()[0].contentDocument.body) : select("body")).select(`[id="${id}"]`);
}, "getDiagramElement");
export { getDiagramElement as t };
