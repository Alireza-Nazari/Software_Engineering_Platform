type Customer = { name: string };

function parseCustomer(text: string): Customer {
  const value: unknown = JSON.parse(text);
  if (typeof value !== "object" || value === null) {
    throw new Error("expected an object");
  }
  if (!("name" in value) || typeof value.name !== "string") {
    throw new Error("expected a string name");
  }
  const name = value.name.trim();
  if (name.length === 0) throw new Error("expected a nonempty name");
  return { name };
}

const documents = ['{"name":" Mira "}', '{"name":17}', 'null'];
for (const document of documents) {
  try {
    console.log(parseCustomer(document).name);
  } catch (error: unknown) {
    console.log(error instanceof Error ? error.message : "unexpected failure");
  }
}
