// Stop recomputing cached zeros
// Edit the implementation; leave the tests below unchanged.

class KeyedCache<T> {
  private values = new Map<string, T>();

  getOrCreate(key: string, create: () => T): T {
    const cached = this.values.get(key);
    if (cached) {
      return cached;
    }
    const fresh = create();
    this.values.set(key, fresh);
    return fresh;
  }
}

// Automatic tests
function test_builds_once(): void {
  const cache = new KeyedCache<number>();
  let builds = 0;
  const make = (): number => {
    builds += 1;
    return 7;
  };
  cache.getOrCreate("a", make);
  cache.getOrCreate("a", make);
  if (builds !== 1) throw new Error("A cached value must be built once");
}
function test_zero_is_cached(): void {
  const cache = new KeyedCache<number>();
  let builds = 0;
  const make = (): number => {
    builds += 1;
    return 0;
  };
  cache.getOrCreate("zero", make);
  const again = cache.getOrCreate("zero", make);
  if (again !== 0 || builds !== 1) throw new Error("Zero must be cached");
}
function test_false_and_empty_text_are_cached(): void {
  const flags = new KeyedCache<boolean>();
  const texts = new KeyedCache<string>();
  let builds = 0;
  flags.getOrCreate("f", () => { builds += 1; return false; });
  flags.getOrCreate("f", () => { builds += 1; return true; });
  texts.getOrCreate("t", () => { builds += 1; return ""; });
  texts.getOrCreate("t", () => { builds += 1; return "x"; });
  if (builds !== 2) throw new Error("False and empty text must be cached");
}
function test_undefined_can_be_cached(): void {
  const cache = new KeyedCache<string | undefined>();
  let builds = 0;
  cache.getOrCreate("u", () => { builds += 1; return undefined; });
  cache.getOrCreate("u", () => { builds += 1; return undefined; });
  if (builds !== 1) throw new Error("A stored undefined still counts as cached");
}
function test_keys_are_separate(): void {
  const cache = new KeyedCache<string>();
  cache.getOrCreate("a", () => "A");
  if (cache.getOrCreate("b", () => "B") !== "B") throw new Error("Keys are independent");
}
test_builds_once();
test_zero_is_cached();
test_false_and_empty_text_are_cached();
test_undefined_can_be_cached();
test_keys_are_separate();
console.log("cache tests passed");
