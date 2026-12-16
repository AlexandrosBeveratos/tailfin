"""Materials and body station datum for the A350-1000."""

from _shared.airframe import TAU as TAU
from _shared.airframe import AirframePart, group
from _shared.airframe import interp as interp
from _shared.airframe import subdivide as subdivide

PAINTS = {
    "Porcelain": ("ebeff3", 0.265, 0.14),
    "Skin": ("f7f8fb", 0.255, 0.12),
    "Wing": ("ebedf1", 0.32, 0.19),
    "Fin": ("10264a", 0.23, 0.26),
    "Ink": ("101e35", 0.24, 0.31),
    "Gold": ("e7a45d", 0.29, 0.4),
    "Copper": ("d86522", 0.26, 0.29),
    "Nacelle": ("172b49", 0.27, 0.26),
    "Titanium": ("b6c3d1", 0.26, 0.83),
    "Alloy": ("8796a3", 0.31, 0.65),
    "Seal": ("242e38", 0.53, 0.04),
    "Rubber": ("0c1118", 0.66, 0.02),
    "Glass": ("182736", 0.078, 0.57),
    "Skylight": ("1f394f", 0.085, 0.41),
    "Vane": ("525f6a", 0.34, 0.67),
    "Thermal": ("665c56", 0.35, 0.78),
    "Panel": ("656f7c", 0.53, 0.052),
    "Plate": ("ffffff", 0.51, 0.045),
    "Woodgrain": ("5d636b", 0.36, 0.07),
    "Vent": ("070a10", 0.64, 0.13),
    "Inlay": ("a6acb4", 0.41, 0.12),
    "Webbing": ("303542", 0.64, 0.012),
    "Seat": ("7b7775", 0.88, 0.014),
    "Backlit": ("ddddcc", 0.53, 0.043),
    "Button": ("374353", 0.42, 0.17),
    "Leather": ("454d59", 0.63, 0.018),
    "Glare": ("30333b", 0.67, 0.024),
    "Grip": ("141b24", 0.43, 0.07),
    "Keys": ("798ca0", 0.35, 0.25),
    "Lamps": ("f9c679", 0.27, 0.2),
    "Panes": ("111926", 0.33, 0.09),
    "Readout": ("192b3c", 0.35, 0.2),
    "Red": ("ff3725", 0.22, 0.15),
    "Mat_NavRed": ("ff1203", 0.23, 0.16),
    "Mat_NavGreen": ("03ef91", 0.23, 0.16),
    "Mat_NavWhite": ("ecf6ff", 0.2, 0.11),
    "Beacon": ("ff2b07", 0.17, 0.08),
}


class Part(AirframePart):
    centre = 36.895
    palette = PAINTS


def empty(name, loc=None, parent=None):
    return group(name, Part.centre, loc, parent)
