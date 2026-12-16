"""C-17 station datum, finishes and common curved details."""

from math import cos, sin

from _shared.airframe import TAU, AirframePart, group

SIDES = ((-1, "L"), (1, "R"))
CENTRE = 26.5
HINGE = 29.15
FLOOR = -1.96
LIP = 35.18
CROWN = 42.18
HALF_DOOR = 2.74


class Part(AirframePart):
    centre = CENTRE
    palette = {
        "Skin": ("90969a", 0.52, 0.18),
        "Fin": ("898f94", 0.49, 0.19),
        "Wing": ("969da2", 0.46, 0.22),
        "Fairing": ("8c959c", 0.46, 0.23),
        "Saddle": ("89939b", 0.48, 0.17),
        "Pylon": ("818993", 0.45, 0.21),
        "Dove": ("87919a", 0.50, 0.19),
        "Cowl": ("8e969e", 0.47, 0.21),
        "Graphite": ("626f7b", 0.47, 0.28),
        "FanEdge": ("575858", 0.42, 0.55),
        "FanBlade": ("292a2b", 0.49, 0.47),
        "Alloy": ("9fa7ac", 0.35, 0.74),
        "Nickel": ("cdd3d5", 0.22, 0.91),
        "Thermal": ("796f68", 0.39, 0.72),
        "Titanium": ("50535b", 0.37, 0.78),
        "Carbon": ("20252a", 0.62, 0.12),
        "Rubber": ("14161b", 0.72, 0.02),
        "Glass": ("172737", 0.09, 0.58),
        "Seal": ("282e33", 0.48, 0.23),
        "Ivory": ("d8d6bf", 0.43, 0.22),
        "Ocher": ("e3ad54", 0.56, 0.1),
        "Service": ("ae4a31", 0.55, 0.12),
        "Signal": ("26915a", 0.25, 0.12),
        "HoldRed": ("952316", 0.25, 0.12),
        "Lamp": ("ffe7b9", 0.25, 0.11),
        "CargoLiner": ("a39c8a", 0.68, 0.25),
        "CargoFrame": ("777974", 0.49, 0.45),
        "Track": ("3c4249", 0.68, 0.25),
        "Deck": ("585c5d", 0.70, 0.14),
        "Case": ("272e35", 0.52, 0.08),
        "Console": ("44484d", 0.57, 0.12),
        "Grip": ("1a2023", 0.70, 0.02),
        "Legend": ("e1e1d2", 0.48, 0.08),
        "GreenLamp": ("88ff85", 0.4, 0.1),
        "SideSheet": ("ffffff", 0.85, 0.02),
        "Standby": ("ffffff", 0.29, 0.08),
        "Optic": ("a5cbc3", 0.18, 0.1),
        "Moulding": ("535c66", 0.64, 0.09),
        "Bezel": ("20242c", 0.48, 0.18),
        "Placards": ("e1e0d9", 0.61, 0.12),
        "Engraving": ("ffffff", 0.55, 0.1),
        "Combiner": ("2e4137", 0.12, 0.21),
        "Lens": ("325462", 0.12, 0.42),
        "Guidance": ("141715", 0.49, 0.15),
        "Scope": ("08171d", 0.27, 0.06),
        "Switch": ("c6c4b9", 0.49, 0.19),
        "Seat": ("536474", 0.82, 0.04),
        "Mat_LandingBeam": ("fff5e2", 0.14, 0.1),
        "Mat_NavRed": ("ff1805", 0.18, 0.15),
        "Mat_NavGreen": ("05ff94", 0.18, 0.16),
        "Mat_NavWhite": ("efffff", 0.18, 0.1),
        "Beacon": ("ff2307", 0.20, 0.04),
        "Kraft": ("634326", 0.81, 0.0),
        "Honeycomb": ("967557", 0.76, 0.0),
        "Pallet": ("565548", 0.65, 0.35),
        "Canvas": ("8d8458", 0.88, 0.02),
        "Pack": ("53593e", 0.88, 0.02),
        "Webbing": ("423c2b", 0.79, 0.04),
        "Tape": ("d3c5a2", 0.77, 0.04),
        "DistantFabric": ("ffffff", 0.78, 0.02),
        "Orange": ("dc6727", 0.70, 0.02),
    }

    def cable(self, pts, radius, mat, n=6):
        for a, b in zip(pts, pts[1:], strict=False):
            self.tube(a, b, radius, mat, n)

    def strip(self, path, mat, flip=False):
        previous = None
        for a, b in path:
            row = self.row([a, b])
            if previous:
                self.bridge(previous, row, mat, reverse=flip, closed=False)
            previous = row


def ring(x, h, s, rx, ry, n=36):
    return [(x + rx * cos(i * TAU / n), h + ry * sin(i * TAU / n), s) for i in range(n)]


def empty(name, loc=None, parent=None):
    return group(name, CENTRE, loc, parent)
