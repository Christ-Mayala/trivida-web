"""Check two opaque sRGB hex colors without sending data or reading files."""
import argparse
import re


def luminance(token):
    if not re.fullmatch(r"#[0-9a-fA-F]{6}", token):
        raise argparse.ArgumentTypeError("Couleur opaque attendue au format #RRGGBB")
    rgb = [int(token[i:i+2], 16) / 255 for i in (1, 3, 5)]
    linear = [v / 12.92 if v <= 0.04045 else ((v + .055) / 1.055) ** 2.4 for v in rgb]
    return sum(v * w for v, w in zip(linear, (.2126, .7152, .0722)))


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("foreground", type=luminance)
    parser.add_argument("background", type=luminance)
    parser.add_argument("--minimum", type=float, default=4.5)
    args = parser.parse_args()
    if not 1 <= args.minimum <= 21:
        parser.error("Seuil attendu entre 1 et 21")
    lo, hi = sorted((args.foreground, args.background))
    ratio = (hi + .05) / (lo + .05)
    ok = ratio >= args.minimum
    print(f"{ratio:.4f}:1 | seuil {args.minimum:g}:1 | {'atteint' if ok else 'insuffisant'}")
    return 0 if ok else 1


if __name__ == "__main__":
    raise SystemExit(main())
