import assert from "node:assert/strict";
import { mock } from "node:test";
import { environmentManager, QueryClient, QueryObserver } from "@tanstack/react-query";
import { issueKey } from "./api.ts";

// Exercise real Query timers without waiting five minutes or launching a browser.
const wasServer = environmentManager.isServer();
environmentManager.setIsServer(() => false);
mock.timers.enable({ apis: ["Date", "setTimeout", "setInterval"], now: 1_000 });
const client = new QueryClient();
try {
  let calls = 0;
  const options = {
    queryKey: issueKey(7, "open"),
    queryFn: async () => { calls += 1; return "Fix login"; },
    staleTime: 30_000,
    gcTime: 300_000,
    retry: false,
  };
  const first = new QueryObserver(client, options);
  const leave = first.subscribe(() => {});
  const query = first.getCurrentQuery();
  const snapshot = () => [query.state.data, query.state.dataUpdatedAt, query.getObserversCount(), query.state.status, query.state.fetchStatus];
  assert.deepEqual(snapshot(), [undefined, 0, 1, "pending", "fetching"]); // Step 1
  await client.query(options);
  assert.deepEqual(snapshot(), ["Fix login", 1_000, 1, "success", "idle"]); // Step 2
  assert.equal(first.options.refetchOnReconnect, true);
  // Mount/focus use an implicit true default, not a literal property in getDefaultOptions().
  assert.equal(first.shouldFetchOnWindowFocus(), false);
  assert.equal(first.shouldFetchOnReconnect(), false);
  const noReturnOptions = { ...options, queryKey: ["no-return"], queryFn: async () => "Saved" };
  const noReturn = new QueryObserver(client, noReturnOptions);
  const leaveForever = noReturn.subscribe(() => {});
  await client.query(noReturnOptions);

  mock.timers.tick(10_000);
  leave();
  leaveForever();
  assert.deepEqual(snapshot(), ["Fix login", 1_000, 0, "success", "idle"]); // Step 3
  mock.timers.tick(10_000);
  assert.equal(query.isStaleByTime(30_000), false); // t=20
  assert.equal(query.state.data, "Fix login");
  mock.timers.tick(10_000);
  assert.equal(query.isStaleByTime(30_000), true); // t=30, Step 4
  assert.deepEqual(snapshot(), ["Fix login", 1_000, 0, "success", "idle"]);
  assert.equal(calls, 1);
  assert.equal(first.shouldFetchOnWindowFocus(), true);
  assert.equal(first.shouldFetchOnReconnect(), true);
  first.setOptions({ ...options, refetchOnWindowFocus: false, refetchOnReconnect: false });
  assert.equal(first.shouldFetchOnWindowFocus(), false);
  assert.equal(first.shouldFetchOnReconnect(), false);
  mock.timers.tick(10_000);
  assert.equal(query.isStaleByTime(30_000), true); // t=40
  assert.equal(calls, 1); // Becoming stale alone did not fetch.
  assert.equal(query.state.data, "Fix login");

  const returning = new QueryObserver(client, options);
  const leaveAgain = returning.subscribe(() => {});
  assert.deepEqual(snapshot(), ["Fix login", 1_000, 1, "success", "fetching"]); // Step 5
  assert.equal(returning.getCurrentResult().data, "Fix login");
  assert.equal(returning.getCurrentResult().fetchStatus, "fetching");
  await client.query(options);
  assert.equal(calls, 2);
  returning.setOptions({ ...options, refetchOnWindowFocus: "always", refetchOnReconnect: "always" });
  assert.equal(returning.shouldFetchOnWindowFocus(), true);
  assert.equal(returning.shouldFetchOnReconnect(), true);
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

  console.log("Policy checks passed: all five Stepper snapshots; t=20 fresh, t=30 no request, t=40 stale return refreshes, t=310 unused data collected; focus/reconnect defaults, false/always, disabled retention, and manual refresh.");
} finally {
  client.clear();
  mock.timers.reset();
  environmentManager.setIsServer(() => wasServer);
}
