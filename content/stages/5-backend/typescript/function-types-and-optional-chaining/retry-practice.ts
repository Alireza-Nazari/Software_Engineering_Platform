// Stop enabling disabled retries
// Edit the implementation; leave the tests below unchanged.

type Config = { retry?: { count?: number | null } };

function retries(config?: Config): number {
  return config?.retry?.count || 3;
}

// Automatic tests
function test_missing_config(): void {
  if (retries() !== 3 || retries(undefined) !== 3) {
    throw new Error("Missing config should default to three");
  }
}
function test_missing_nested_values(): void {
  if (retries({}) !== 3 || retries({ retry: {} }) !== 3) {
    throw new Error("Missing nested values should default to three");
  }
  if (retries({ retry: undefined }) !== 3 || retries({ retry: { count: undefined } }) !== 3) {
    throw new Error("Explicit undefined should also use the default");
  }
}
function test_null_count(): void {
  if (retries({ retry: { count: null } }) !== 3) throw new Error("Null should use the default");
}
function test_zero_disables_retries(): void {
  if (retries({ retry: { count: 0 } }) !== 0) throw new Error("Zero must disable retries");
}
function test_positive_count(): void {
  if (retries({ retry: { count: 5 } }) !== 5) throw new Error("A supplied count must survive");
}
test_missing_config();
test_missing_nested_values();
test_null_count();
test_zero_disables_retries();
test_positive_count();
console.log("retry tests passed");
