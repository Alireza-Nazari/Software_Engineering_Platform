import ast
from pathlib import Path

def main() -> None:
    source = Path(__file__).with_name("quote_demo.py").read_text(encoding="utf-8")
    tree = ast.parse(source)
    selected = {"Quoter", "QuoteHandler", "BuggyQuoteHandler"}
    for cls in tree.body:
        if not isinstance(cls, ast.ClassDef) or cls.name not in selected:
            continue
        for method in cls.body:
            if not isinstance(method, ast.FunctionDef):
                continue
            calls = [node for node in ast.walk(method) if isinstance(node, ast.Call)]
            for call in sorted(calls, key=lambda node: node.lineno):
                if isinstance(call.func, ast.Attribute):
                    print(f"{cls.name}.{method.name} -> {ast.unparse(call.func)}")

if __name__ == "__main__":
    main()
