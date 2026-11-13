const started = performance.now();
const order: string[] = ["scheduled timer"];

setTimeout((): void => {
  const late = performance.now() - started;
  console.log("timer ran after >= 50 ms:", late >= 50);
  console.log("order:", order.join(" -> "));
}, 0);

while (performance.now() - started < 50) {
  // Intentional bug: busy-wait holds the only JavaScript thread.
}
order.push("busy loop done");
