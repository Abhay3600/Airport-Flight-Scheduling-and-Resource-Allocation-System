"""[A1] The exemption rule (PRD §5.2), shared by E3 (placement) and the E4 verifier (independent check),
as common/slots.py is for the slot maths. The only place the rule is written down in code."""

from __future__ import annotations

from .models import CapacityEvent, Flight


def announce_time(event: CapacityEvent, announce_lead: int) -> int:
    return event.start_time - announce_lead


def is_exempt(f: Flight, event: CapacityEvent, announce_lead: int, radius_km: int) -> bool:
    """Exempt = airborne at the announcement (final leg departed by then) or final leg longer than the radius.
    A flight with no route data (scenario made before A1) is never exempt."""
    if not f.legs:
        return False
    last = f.legs[-1]
    return last.dep_time <= announce_time(event, announce_lead) or last.distance_km > radius_km
