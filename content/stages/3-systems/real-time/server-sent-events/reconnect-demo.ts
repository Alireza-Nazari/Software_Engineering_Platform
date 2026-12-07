import { createServer } from "node:http";
import { once } from "node:events";

const history: [string, number][] = [["job7-2", 40], ["job7-3", 100]];
const server = createServer((request, response) => {
    const cursor = request.headers["last-event-id"] ?? "";
    console.log(`${request.method} cursor=${cursor || "(none)"}`);
    const position = history.findIndex(([id]) => id === cursor);
    if (cursor && position === -1) {
        response.writeHead(409).end(); // This demo stops on unknown history.
        return;
    }
    const next = history[position + 1];
    if (!next) {
        response.writeHead(204).end();
        return;
    }
    response.writeHead(200, {
        "Content-Type": "text/event-stream",
        "Cache-Control": "no-store",
    });
    const [id, percent] = next;
    // End after one event to force automatic reconnection in this experiment.
    response.end(`retry: 10\nid: ${id}\ndata: ${percent}\n\n`);
});

server.listen(0, "127.0.0.1"); // Port zero asks the OS for an available port.
await once(server, "listening");
const address = server.address();
if (address === null || typeof address === "string") {
    server.close();
    throw new Error("expected a TCP listening address");
}
const source = new EventSource(`http://127.0.0.1:${address.port}/events`);
try {
    await new Promise<void>((resolve, reject) => {
        const deadline = setTimeout(() => reject(new Error("demo timed out")), 5000);
        source.onmessage = (event) => console.log(`${event.lastEventId}: ${event.data}%`);
        source.onerror = () => {
            if (source.readyState === EventSource.CLOSED) {
                clearTimeout(deadline);
                console.log(`stopped; state=${source.readyState}`);
                resolve();
            }
        };
    });
} finally {
    source.close();
    server.close();
    server.closeAllConnections();
}
