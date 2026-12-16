"""Airports, distances and flying times (PRD §5.2, amendment A1). The only place these are computed.

Coordinates are public airport reference points, stored as integer micro-degrees so every value
derived from them is deterministic. Distances are rounded to whole km and times to whole minutes.
"""

from __future__ import annotations

import math
from dataclasses import dataclass

EARTH_RADIUS_KM = 6371.0
CRUISE_KMH = 800          # cruise speed used for leg times
LEG_OVERHEAD_MIN = 20     # taxi, climb and descent per leg
STOP_GROUND_MIN = 40      # ground time at an intermediate stop
DEFAULT_HUB = "BLR"


@dataclass(frozen=True)
class AirportRef:
    airport_id: int  # fixed id, the same in every database
    code: str
    name: str
    lat_e6: int
    lon_e6: int


# Ids are fixed: never renumber, only append.
AIRPORTS: tuple[AirportRef, ...] = (
    AirportRef(1, "BLR", "Bengaluru", 13_198_600, 77_706_600),
    AirportRef(2, "MAA", "Chennai", 12_994_100, 80_170_900),
    AirportRef(3, "HYD", "Hyderabad", 17_240_300, 78_429_400),
    AirportRef(4, "COK", "Kochi", 10_152_000, 76_401_900),
    AirportRef(5, "TRV", "Thiruvananthapuram", 8_482_100, 76_920_100),
    AirportRef(6, "IXE", "Mangaluru", 12_961_300, 74_890_100),
    AirportRef(7, "HBX", "Hubballi", 15_361_700, 75_084_900),
    AirportRef(8, "GOI", "Goa", 15_380_800, 73_831_400),
    AirportRef(9, "BOM", "Mumbai", 19_089_600, 72_865_600),
    AirportRef(10, "PNQ", "Pune", 18_582_100, 73_919_700),
    AirportRef(11, "AMD", "Ahmedabad", 23_077_200, 72_634_700),
    AirportRef(12, "NAG", "Nagpur", 21_092_200, 79_047_200),
    AirportRef(13, "BBI", "Bhubaneswar", 20_244_400, 85_817_800),
    AirportRef(14, "DEL", "Delhi", 28_556_200, 77_100_000),
    AirportRef(15, "JAI", "Jaipur", 26_824_200, 75_812_200),
    AirportRef(16, "LKO", "Lucknow", 26_760_600, 80_889_300),
    AirportRef(17, "CCU", "Kolkata", 22_654_700, 88_446_700),
    AirportRef(18, "GAU", "Guwahati", 26_106_100, 91_585_900),
    AirportRef(19, "DXB", "Dubai", 25_253_200, 55_365_700),
    AirportRef(20, "DOH", "Doha", 25_273_100, 51_608_100),
    AirportRef(21, "SIN", "Singapore", 1_364_400, 103_991_500),
)

BY_CODE: dict[str, AirportRef] = {a.code: a for a in AIRPORTS}


def distance_km(a: str, b: str) -> int:
    """Great-circle (haversine) distance between two airports, rounded to whole km."""
    p, q = BY_CODE[a], BY_CODE[b]
    lat1, lon1 = math.radians(p.lat_e6 / 1e6), math.radians(p.lon_e6 / 1e6)
    lat2, lon2 = math.radians(q.lat_e6 / 1e6), math.radians(q.lon_e6 / 1e6)
    h = math.sin((lat2 - lat1) / 2) ** 2 + math.cos(lat1) * math.cos(lat2) * math.sin((lon2 - lon1) / 2) ** 2
    return round(2 * EARTH_RADIUS_KM * math.asin(math.sqrt(h)))


BANDS = ("<500", "500-1000", ">1000")  # final-leg distance bands for the results (PRD §5.2)


def distance_band(dist_km: int) -> str:
    return BANDS[0] if dist_km < 500 else BANDS[1] if dist_km <= 1000 else BANDS[2]


def leg_minutes(dist_km: int) -> int:
    """Block time of one leg: distance at cruise speed (rounded half up, integer maths) plus overhead."""
    return (dist_km * 60 + CRUISE_KMH // 2) // CRUISE_KMH + LEG_OVERHEAD_MIN
