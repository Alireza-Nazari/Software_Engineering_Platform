// Node.js 26.8.1; a loopback fixture, not a production server.
import { createServer } from "node:http";
import { once } from "node:events";

const server = createServer(async (request, response) => {
  response.setHeader("Content-Type", "application/json");
  if (request.method !== "POST" || request.url !== "/tasks") {
    response.writeHead(404);
    response.end(JSON.stringify({ message: "Missing" }));
    return;
  }
  try {
    request.setEncoding("utf8");
    let text = "";
    for await (const chunk of request) text += chunk;
    const value = JSON.parse(text);
    if (value === null || typeof value !== "object" ||
        Array.isArray(value) || typeof value.title !== "string") {
      throw new Error("Expected a title");
    }
    response.writeHead(201);
    response.end(JSON.stringify({ id: 4, title: value.title }));
  } catch {
    response.writeHead(400);
    response.end(JSON.stringify({ message: "Invalid task" }));
  }
});

server.listen(0, "127.0.0.1");
await once(server, "listening");
const address = server.address();
if (address === null || typeof address === "string") throw new Error("No TCP address");
const base = "http://127.0.0.1:" + address.port;

// Client: the same status/body checks apply to a browser fetch call.
try {
  const text = JSON.stringify({ title: "Water plants" });
  const response = await fetch(base + "/tasks", {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      Accept: "application/json",
    },
    body: text,
  });
  console.log("sent:", text);
  if (!response.ok) throw new Error("HTTP " + response.status);
  const task = await response.json();
  if (task === null || typeof task !== "object" ||
      Array.isArray(task) || typeof task.title !== "string") {
    throw new Error("Expected a task with a string title");
  }
  console.log("created:", response.status, task.title);

  try {
    const missing = await fetch(base + "/missing");
    if (!missing.ok) throw new Error("HTTP " + missing.status);
    await missing.json();
  } catch (error) {
    console.log("missing:", error.message);
  }
} finally {
  await new Promise((resolve, reject) => {
    server.close((error) => error ? reject(error) : resolve(undefined));
    server.closeAllConnections();
  });
}
