from blueprint_demo import create_app

app = create_app()
print(app.url_map)
for rule in app.url_map.iter_rules():
    print(type(rule).__name__, rule.rule, "->", rule.endpoint)
print(sorted(app.view_functions))
print(app.view_functions["catalog.item"](item_id=7))
