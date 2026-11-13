import sentry_sdk

from local_capture import start_local

recorder = start_local()
for request_id in ("demo-a", "demo-b"):
    with sentry_sdk.isolation_scope() as scope:
        scope.set_tag("feature", "catalog")
        scope.set_context("request_link", {"id": request_id})
        sentry_sdk.add_breadcrumb(
            category="catalog", message="price lookup started", level="info"
        )
        try:
            raise LookupError("price table unavailable")
        except LookupError as error:
            sentry_sdk.capture_exception(error)

sentry_sdk.capture_message("outside request", level="info")
for event in recorder.events:
    link = event.get("contexts", {}).get("request_link", {})
    breadcrumbs = event.get("breadcrumbs", {})
    assert isinstance(breadcrumbs, dict)
    crumbs = breadcrumbs.get("values", [])
    print(link.get("id", "none"), len(crumbs))
