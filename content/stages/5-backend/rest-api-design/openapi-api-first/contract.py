"""Print the lesson's complete OpenAPI 3.1.1 document as JSON."""

import json
from typing import Any

NEW_TASK: dict[str, Any] = {
    "type": "object",
    "required": ["title"],
    "additionalProperties": False,
    "properties": {
        "title": {"type": "string", "minLength": 1, "maxLength": 80},
        "done": {"type": "boolean", "default": False},
    },
}
TASK: dict[str, Any] = {
    "type": "object",
    "required": ["id", "title", "done"],
    "properties": {
        "id": {"type": "integer", "minimum": 1},
        "title": {"type": "string", "minLength": 1, "maxLength": 80},
        "done": {"type": "boolean"},
    },
}
ERROR: dict[str, Any] = {
    "type": "object",
    "required": ["code", "message"],
    "properties": {
        "code": {"type": "string"},
        "message": {"type": "string"},
    },
}


def media(schema_name: str, example_name: str, value: dict[str, Any]) -> dict[str, Any]:
    return {
        "application/json": {
            "schema": {"$ref": f"#/components/schemas/{schema_name}"},
            "examples": {example_name: {"value": value}},
        }
    }


SPEC: dict[str, Any] = {
    "openapi": "3.1.1",
    "info": {"title": "Task API", "version": "1.0.0"},
    "servers": [{"url": "https://tasks.example.test"}],
    "tags": [{"name": "tasks", "description": "Create and read tasks."}],
    "paths": {
        "/tasks": {
            "post": {
                "operationId": "create_task",
                "tags": ["tasks"],
                "summary": "Create a task",
                "description": "The server assigns id and uses done=false when omitted.",
                "requestBody": {
                    "required": True,
                    "content": media("NewTask", "new", {"title": "Read contract"}),
                },
                "responses": {
                    "201": {
                        "description": "Task created",
                        "content": media("Task", "created", {"id": 7, "title": "Read contract", "done": False}),
                    },
                    "400": {
                        "description": "Invalid task input",
                        "content": media("Error", "invalid", {"code": "invalid_task", "message": "Check task fields"}),
                    },
                },
            }
        },
        "/tasks/{task_id}": {
            "get": {
                "operationId": "get_task",
                "tags": ["tasks"],
                "summary": "Read a task",
                "parameters": [{
                    "name": "task_id", "in": "path", "required": True,
                    "schema": {"type": "integer", "minimum": 1},
                }],
                "responses": {
                    "200": {
                        "description": "Task found",
                        "content": media("Task", "found", {"id": 7, "title": "Read contract", "done": False}),
                    },
                    "404": {"$ref": "#/components/responses/NotFound"},
                },
            }
        },
    },
    "components": {
        "schemas": {"NewTask": NEW_TASK, "Task": TASK, "Error": ERROR},
        "responses": {
            "NotFound": {
                "description": "No task has this id",
                "content": media("Error", "missing", {"code": "not_found", "message": "Task not found"}),
            }
        },
    },
}

if __name__ == "__main__":
    print(json.dumps(SPEC, indent=2))
