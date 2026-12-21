"""Generate PNG versions of the MindCards graph logo using the standard library."""
import math
import struct
import zlib
from pathlib import Path

OUT = Path(__file__).resolve().parent.parent / "public" / "icons"
OUT.mkdir(parents=True, exist_ok=True)


def segment_distance(x, y, ax, ay, bx, by):
    dx, dy = bx - ax, by - ay
    t = max(0, min(1, ((x - ax) * dx + (y - ay) * dy) / (dx * dx + dy * dy)))
    return math.hypot(x - ax - t * dx, y - ay - t * dy)


def pixel(x, y, badge):
    nodes = [(32, 20), (20, 44), (44, 44)]
    lines = [(32, 20, 32, 32), (32, 32, 20, 44), (32, 32, 44, 44)]
    for i, (cx, cy) in enumerate(nodes):
        if math.hypot(x - cx, y - cy) <= 5:
            return [(99, 102, 241, 255), (16, 185, 129, 255), (129, 140, 248, 255)][i] if not badge else (255, 255, 255, 255)
    if any(segment_distance(x, y, *line) <= 1.6 for line in lines):
        return (255, 255, 255, 255) if badge else (99, 102, 241, 255)
    return (0, 0, 0, 0) if badge else (13, 16, 23, 255)


def write_png(name, size, badge=False):
    rows = bytearray()
    for y in range(size):
        rows.append(0)
        for x in range(size):
            samples = [pixel((x + ox) * 64 / size, (y + oy) * 64 / size, badge)
                       for ox, oy in [(0.25, 0.25), (0.75, 0.25), (0.25, 0.75), (0.75, 0.75)]]
            rows.extend(round(sum(s[c] for s in samples) / 4) for c in range(4))

    def chunk(kind, data):
        return struct.pack(">I", len(data)) + kind + data + struct.pack(">I", zlib.crc32(kind + data) & 0xffffffff)

    content = b"\x89PNG\r\n\x1a\n" + chunk(b"IHDR", struct.pack(">IIBBBBB", size, size, 8, 6, 0, 0, 0))
    (OUT / name).write_bytes(content + chunk(b"IDAT", zlib.compress(rows, 9)) + chunk(b"IEND", b""))


write_png("mindcards-192.png", 192)
write_png("mindcards-512.png", 512)
write_png("notification-badge.png", 96, True)
