"""Check this document and its examples; demonstrate a response regression."""

from typing import Any

from jsonschema import Draft202012Validator
from openapi_spec_validator import validate

from contract import SPEC, TASK


def resolve(node: dict[str, Any]) -> dict[str, Any]:
    # Only "#/components/<group>/<name>" is supported. JSON Pointer escapes
    # (~1 for "/", ~0 for "~") are NOT decoded, so a path such as
    # /tasks/{task_id} (written #/paths/~1tasks~1{task_id}) cannot be resolved.
    if "$ref" not in node:
        return node
    prefix, group, name = node["$ref"].rsplit("/", 2)
    if prefix != "#/components":
        raise ValueError("Only local component references are supported here")
    result: dict[str, Any] = SPEC["components"][group][name]
    return result


def check_examples() -> int:
    count = 0
    for path_item in SPEC["paths"].values():
        for operation in path_item.values():
            messages = list(operation["responses"].values())
            if "requestBody" in operation:
                messages.append(operation["requestBody"])
            for message in messages:
                for media_type in resolve(message).get("content", {}).values():
                    schema = resolve(media_type["schema"])
                    Draft202012Validator.check_schema(schema)
                    validator = Draft202012Validator(schema)
                    for example in media_type.get("examples", {}).values():
                        validator.validate(example["value"])
                        count += 1
    return count


if __name__ == "__main__":
    validate(SPEC)
    print("OpenAPI document: valid")
    print(f"Valid examples: {check_examples()}")
    validator = Draft202012Validator(TASK)
    buggy = {"id": 7, "title": "Read contract"}
    fixed = {**buggy, "done": False}
    print("Buggy response:", sorted(error.validator for error in validator.iter_errors(buggy)))
    print("Fixed response:", validator.is_valid(fixed))
