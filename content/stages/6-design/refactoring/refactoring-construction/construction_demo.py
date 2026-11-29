class Parcel:
    def __init__(self, tracking: str, service: str) -> None:
        if not tracking:
            raise ValueError("tracking required")
        self._tracking = tracking
        self.service = service

    @property
    def tracking(self) -> str:
        return self._tracking

def make_standard_parcel(tracking: str) -> Parcel:
    return Parcel(tracking, "standard")

def legacy_render_label(parcel: Parcel, audit: list[str]) -> str:
    audit.append(f"start:{parcel.tracking}")
    if parcel.service != "standard":
        raise ValueError("unsupported service")
    label = f"{parcel.tracking}|STANDARD"
    audit.append(f"done:{parcel.tracking}")
    return label

class LabelCommand:
    def __init__(self, parcel: Parcel, audit: list[str]) -> None:
        self._parcel = parcel
        self._audit = audit

    def execute(self) -> str:
        self._audit.append(f"start:{self._parcel.tracking}")
        label = self._format_label()
        self._audit.append(f"done:{self._parcel.tracking}")
        return label

    def _format_label(self) -> str:
        if self._parcel.service != "standard":
            raise ValueError("unsupported service")
        return f"{self._parcel.tracking}|STANDARD"

def render_label(parcel: Parcel, audit: list[str]) -> str:
    return LabelCommand(parcel, audit).execute()

if __name__ == "__main__":
    events: list[str] = []
    print(render_label(make_standard_parcel("P-17"), events))
    print(events)
    failed_events: list[str] = []
    try:
        render_label(Parcel("P-18", "express"), failed_events)
    except ValueError as error:
        print(str(error))
    print(failed_events)
