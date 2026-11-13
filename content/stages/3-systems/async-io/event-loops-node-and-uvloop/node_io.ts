import { readFile } from "node:fs";

readFile(new URL(import.meta.url), (error): void => {
  if (error) throw error;
  console.log("file callback");
  setTimeout((): void => { console.log("timer"); }, 0);
  setImmediate((): void => { console.log("check"); });
  process.nextTick((): void => { console.log("nextTick"); });
  queueMicrotask((): void => { console.log("microtask"); });
  console.log("callback returns");
});
