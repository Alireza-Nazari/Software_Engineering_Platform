import { createServer } from "node:http";

const history: [string, number][] = [["job7-1", 10], ["job7-2", 40], ["job7-3", 100]];
const server = createServer((request, response) => {
    const cursor = request.headers["last-event-id"] ?? "";
    const position = history.findIndex(([id]) => id === cursor);
    if (cursor && position === -1) {
        response.writeHead(409).end();
        return;
    }
    response.writeHead(200, {
        "Content-Type": "text/event-stream",
        "Cache-Control": "no-store",
    });
    for (const [id, percent] of history.slice(position + 1)) {
        response.write(`id: ${id}\nevent: progress\ndata: {"percent":${percent}}\n\n`);
    }
    response.end("event: done\ndata: complete\n\n");
});
server.listen(8787, "127.0.0.1");
