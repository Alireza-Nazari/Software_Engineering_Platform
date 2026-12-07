import { checkScript } from "./csp.ts";

const weak = "script-src 'self' 'unsafe-inline'";
const strong = "script-src 'self' 'nonce-abc123'";
const injected = { inlineBody: "steal()" };

for (const [label, policy] of [["weak", weak], ["strong", strong]]) {
  const d = checkScript(policy, injected, "https://app.example.test");
  console.log(`${label}: allowed=${d.allowed} (${d.reason})`);
}
