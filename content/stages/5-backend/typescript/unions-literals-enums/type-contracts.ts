// Checked by verify.ts. These functions are deliberately not called: rejected
// assignments test the compiler, and must not become runtime demonstrations.
function checkObjectContracts(): void {
  type Identified = { id: string };
  type Traced = { requestId: string };
  const identified = { id: "r-1" };
  const traced = { requestId: "req-1" };
  const both = { id: "r-1", requestId: "req-1" };
  const choices: (Identified | Traced)[] = [identified, traced, both];
  const complete: Identified & Traced = both;
  const idView: Identified = both;
  const traceView: Traced = both;
  // @ts-expect-error: an intersection requires requestId too.
  const missingTrace: Identified & Traced = identified;
  // @ts-expect-error: an intersection requires id too.
  const missingId: Identified & Traced = traced;

  type Conflict = { id: string } & { id: number };
  function impossibleProperty(input: Conflict): never {
    return input.id;
  }
  // @ts-expect-error: string does not satisfy the resulting never property.
  const textId: Conflict = { id: "r-1" };
  // @ts-expect-error: number does not satisfy the resulting never property either.
  const numberId: Conflict = { id: 1 };

  type JsonOnly = { format: "csv" | "json" } & { format: "json" };
  const json: JsonOnly = { format: "json" };
  // @ts-expect-error: the shared field must satisfy both requirements.
  const csv: JsonOnly = { format: "csv" };
}

function checkLiteralContracts(): void {
  let mutable = "csv";
  mutable = "xml";
  // @ts-expect-error: an ordinary let string initializer widens to string.
  const narrow: "csv" = mutable;
  const fixed = "csv";
  const exact: "csv" = fixed;
  const options = { format: "csv" };
  options.format = "xml";
  // @ts-expect-error: the writable object property widens to string.
  const loose: "csv" | "json" = options.format;
  const restricted: { format: "csv" | "json" } = { format: "csv" };
  restricted.format = "json";
  // @ts-expect-error: an annotation still rejects unsupported choices.
  restricted.format = "xml";
  const preset = { format: "csv" } as const;
  const presetValue: "csv" = preset.format;
  // @ts-expect-error: a const assertion makes this literal property read-only.
  preset.format = "csv";

  const existing = { count: 0 };
  const wrapper = { existing } as const;
  wrapper.existing.count = 1;
  // @ts-expect-error: the reference property itself is read-only.
  wrapper.existing = { count: 2 };
  const status: 200 | 404 = 200;
  // @ts-expect-error: a numeric literal union rejects other numeric values.
  const unsupported: 200 | 404 = 500;
  const enabled: true = true;
  const flags: boolean[] = [true, false];
  // @ts-expect-error: a single boolean literal excludes the other value.
  const disabled: true = false;
}

function checkEnumContracts(): void {
  enum Delivery { Standard = "standard", Express = "express" }
  const delivery: Delivery = Delivery.Express;
  // @ts-expect-error: an equal raw string is not a string enum member.
  const raw: Delivery = "express";
  enum Alias { Standard = Delivery.Standard }
  // @ts-expect-error: strings cannot supply an auto-incremented member value.
  enum MissingInitializer { Standard = "standard", Express }
}
