// Run from the repository root:
//   node content/stages/5-backend/frontend-security/cookies-and-token-storage/cookie_lab.ts
// A tiny server that sets a weak and a hardened session cookie. A Node client reads the
// Set-Cookie headers and checks what a server would see when the cookie comes back.
import http from "node:http";

const server = http.createServer((req, res) => {
  const url = new URL(req.url ?? "/", "http://lab.test");
  if (url.pathname === "/login-weak") {
    res.setHeader("Set-Cookie", "sid=k3J9xQ");
    res.end("ok");
  } else if (url.pathname === "/login-strong") {
    res.setHeader("Set-Cookie", "__Host-sid=k3J9xQ; Path=/; Secure; HttpOnly; SameSite=Lax; Max-Age=3600");
    res.end("ok");
  } else if (url.pathname === "/whoami") {
    const cookie = req.headers.cookie ?? "";
    res.end(cookie.includes("sid=k3J9xQ") ? "alice" : "anonymous");
  } else {
    res.statusCode = 404;
    res.end("not found");
  }
});

function flags(setCookie: string): string[] {
  const attrs = setCookie.split(";").slice(1).map((a) => a.trim().split("=")[0].toLowerCase());
  return ["httponly", "secure", "samesite"].filter((f) => !attrs.includes(f));
}

server.listen(0, "127.0.0.1", async () => {
  const { port } = server.address() as { port: number };
  const base = `http://127.0.0.1:${port}`;
  for (const path of ["/login-weak", "/login-strong"]) {
    const res = await fetch(base + path);
    const header = res.headers.getSetCookie()[0];
    console.log(`${path}`);
    console.log(`  Set-Cookie: ${header}`);
    console.log(`  missing: ${flags(header).join(", ") || "nothing"}`);
    const name = header.split("=")[0];
    const value = header.split(";")[0].split("=")[1];
    const back = await fetch(base + "/whoami", { headers: { Cookie: `${name}=${value}` } });
    console.log(`  /whoami with the cookie sent back: ${await back.text()}`);
  }
  server.close();
});
