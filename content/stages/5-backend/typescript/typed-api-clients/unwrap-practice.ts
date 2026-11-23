// Turn a { data, error } result into a value or a thrown ApiError
// Edit the implementation; leave the tests below unchanged.

type Problem = { title: string; status: number };

// The same shape openapi-fetch returns: exactly one of data and error is set.
type ApiResult<T> =
  | { data: T; error?: never; response: { status: number } }
  | { data?: never; error: Problem; response: { status: number } };

class ApiError extends Error {
  readonly status: number;
  constructor(problem: Problem) {
    super(problem.title);
    this.name = "ApiError";
    this.status = problem.status;
  }
}

function unwrap<T>(result: ApiResult<T>): T {
  throw new Error("Implement unwrap");
}

// Automatic tests
function test_returns_data(): void {
  const value: number = unwrap<number>({ data: 5, response: { status: 200 } });
  if (value !== 5) throw new Error("Expected 5");
}
function test_falsy_data_is_still_data(): void {
  if (unwrap<number>({ data: 0, response: { status: 200 } }) !== 0) throw new Error("0 is valid data");
  if (unwrap<string>({ data: "", response: { status: 200 } }) !== "") throw new Error("An empty string is valid data");
  if (unwrap<boolean>({ data: false, response: { status: 200 } }) !== false) throw new Error("false is valid data");
}
function test_error_throws_api_error(): void {
  let caught: unknown;
  try {
    unwrap<number>({ error: { title: "Task not found", status: 404 }, response: { status: 404 } });
  } catch (err) {
    caught = err;
  }
  if (!(caught instanceof ApiError)) throw new Error("Expected an ApiError");
  if (caught.status !== 404 || caught.message !== "Task not found") throw new Error("Keep the status and the title");
}
test_returns_data();
test_falsy_data_is_still_data();
test_error_throws_api_error();
console.log("unwrap tests passed");
