import assert from "node:assert/strict";
import { mock } from "node:test";
import { environmentManager, QueryClient, QueryObserver } from "@tanstack/react-query";

// Exercise real Query timers without waiting five minutes or launching a browser.
const wasServer = environmentManager.isServer();
environmentManager.setIsServer(() => false);
mock.timers.enable({ apis: ["Date", "setTimeout", "setInterval"], now: 1_000 });
const client = new QueryClient();
try {
  let calls = 0;
  const options = {
    queryKey: ["return-visit"],
    queryFn: async () => { calls += 1; return "Fix login"; },
    staleTime: 30_000,
    gcTime: 300_000,
    retry: false,
  };
  const first = new QueryObserver(client, options);
  const leave = first.subscribe(() => {});
  await client.query(options);
  const noReturnOptions = { ...options, queryKey: ["no-return"], queryFn: async () => "Saved" };
  const noReturn = new QueryObserver(client, noReturnOptions);
  const leaveForever = noReturn.subscribe(() => {});
  await client.query(noReturnOptions);

  mock.timers.tick(10_000);
  leave();
  leaveForever();
  mock.timers.tick(10_000);
  const query = client.getQueryCache().find({ queryKey: options.queryKey })!;
  assert.equal(query.isStaleByTime(30_000), false); // t=20
  assert.equal(query.state.data, "Fix login");
  mock.timers.tick(20_000);
  assert.equal(query.isStaleByTime(30_000), true); // t=40
  assert.equal(calls, 1); // Becoming stale alone did not fetch.
  assert.equal(query.state.data, "Fix login");

  const returning = new QueryObserver(client, options);
  const leaveAgain = returning.subscribe(() => {});
  assert.equal(returning.getCurrentResult().data, "Fix login");
  assert.equal(returning.getCurrentResult().fetchStatus, "fetching");
  await client.query(options);
  assert.equal(calls, 2);
  await returning.refetch(); // Explicit refresh works even while fresh.
  assert.equal(calls, 3);

  mock.timers.tick(269_999);
  assert.equal(client.getQueryData(noReturnOptions.queryKey), "Saved");
  mock.timers.tick(1); // t=310, 300 seconds after leaving.
  assert.equal(client.getQueryData(noReturnOptions.queryKey), undefined);
  mock.timers.tick(40_000);
  assert.equal(returning.getCurrentResult().data, "Fix login");
  assert.equal(calls, 3); // An observed entry survived; staleTime did not poll.
  leaveAgain();

  const disabled = new QueryObserver(client, {
    queryKey: ["disabled"], queryFn: async () => "Unused", enabled: false, gcTime: 50,
  });
  const detach = disabled.subscribe(() => {});
  mock.timers.tick(100);
  assert.ok(client.getQueryCache().find({ queryKey: ["disabled"] }));
  assert.equal(disabled.getCurrentResult().isPending, true);
  assert.equal(disabled.getCurrentResult().isLoading, false);
  detach();
  mock.timers.tick(50);
  assert.equal(client.getQueryCache().find({ queryKey: ["disabled"] }), undefined);

  console.log("Policy checks passed: t=20 fresh, t=40 stale return refreshes, t=310 unused data collected; observers prevent collection, and manual refresh ignores freshness.");
} finally {
  client.clear();
  mock.timers.reset();
  environmentManager.setIsServer(() => wasServer);
}
