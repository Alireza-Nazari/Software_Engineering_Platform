import { monitorEventLoopDelay } from "node:perf_hooks";

const histogram = monitorEventLoopDelay({ resolution: 10 });
histogram.enable();

setTimeout((): void => {
  const started = performance.now();
  while (performance.now() - started < 100) {
    // Intentional bug: holds the loop thread for about 100 ms.
  }
}, 30);

setTimeout((): void => {
  histogram.disable();
  console.log("max delay >= 80 ms:", histogram.max / 1e6 >= 80);
  console.log("max delay printed in ms (varies):", Math.round(histogram.max / 1e6));
}, 400);
