function watchProgress(url: string): EventSource {
    const source = new EventSource(url);
    let defaultMessages = 0;
    source.onmessage = () => { defaultMessages += 1; };
    source.addEventListener("progress", (event) => {
        if (source.readyState === EventSource.CLOSED) return;
        if (!(event instanceof MessageEvent)) return;
        let payload: unknown;
        try {
            payload = JSON.parse(event.data);
        } catch {
            source.close();
            console.error("invalid JSON; stream stopped");
            return;
        }
        if (typeof payload !== "object" || payload === null ||
            !("percent" in payload) || typeof payload.percent !== "number" ||
            !Number.isFinite(payload.percent) ||
            payload.percent < 0 || payload.percent > 100) {
            source.close();
            console.error("invalid progress payload; stream stopped");
            return;
        }
        console.log(`${event.lastEventId}: ${payload.percent}%`);
    });
    source.addEventListener("done", () => {
        if (source.readyState === EventSource.CLOSED) return;
        source.close();
        console.log(`default messages=${defaultMessages}`);
        console.log(`complete; state=${source.readyState}`);
    });
    source.addEventListener("error", () => {
        console.log(source.readyState === EventSource.CLOSED
            ? "stream stopped" : "reconnecting");
    });
    return source;
}

const wire = 'id: job7-2\nevent: progress\ndata: {"percent":40}\n\n'
    + 'id: job7-3\nevent: progress\ndata: {"percent":100}\n\n'
    + 'event: done\ndata: complete\n\n';
watchProgress("data:text/event-stream," + encodeURIComponent(wire));
