console.log("start");
setImmediate((): void => { console.log("check"); });
queueMicrotask((): void => { console.log("microtask"); });
console.log("end");
