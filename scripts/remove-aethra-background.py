"""Local, optional Aethra cutouts. Originals are never changed.

Install in an isolated environment with scripts/aethra-art-requirements.txt.
Usage: python scripts/remove-aethra-background.py --output <folder> <image> [image ...]
The first run downloads IS-Net general-use weights to REMBG_HOME (or the local
application cache). Inference runs on the CPU, without a hosted service.
"""

import argparse
import os
from pathlib import Path
import sys
import time


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--output", required=True, type=Path, help="Pasta separada para PNGs")
    parser.add_argument("images", nargs="+", type=Path, help="Imagens de origem")
    args = parser.parse_args()
    sources = [p.resolve() for p in args.images]
    output = args.output.resolve()
    destinations = [output / (p.stem + ".png") for p in sources]
    if len(set(destinations)) != len(destinations):
        parser.error("Nomes de saída repetidos")
    for source, destination in zip(sources, destinations):
        if not source.is_file() or source.suffix.lower() not in {".jpg", ".jpeg", ".png", ".webp", ".avif"}:
            parser.error(f"Origem inválida: {source}")
        if destination.exists() or source == destination:
            parser.error(f"A saída já existe ou coincide com a origem: {destination}")

    cache = Path(os.environ.get("LOCALAPPDATA", Path.home() / ".cache")) / "Nexus-Desenvolvimento" / "background-removal" / "models"
    os.environ.setdefault("REMBG_HOME", str(cache))
    os.environ.setdefault("OMP_NUM_THREADS", "4")
    from PIL import Image, ImageOps
    import onnxruntime as ort
    from rembg import new_session, remove

    options = ort.SessionOptions()
    options.intra_op_num_threads = int(os.environ["OMP_NUM_THREADS"])
    options.inter_op_num_threads = int(os.environ["OMP_NUM_THREADS"])
    session = None
    output.mkdir(parents=True, exist_ok=True)
    for source, destination in zip(sources, destinations):
        start = time.monotonic()
        with Image.open(source) as image:
            original = ImageOps.exif_transpose(image).convert("RGBA")
            # Preserve genuine alpha already provided by the image generator.
            if original.getchannel("A").getextrema()[0] < 255:
                cutout = original
            else:
                if session is None:
                    session = new_session("isnet-general-use", sess_opts=options, providers=["CPUExecutionProvider"])
                cutout = remove(original.convert("RGB"), session=session).convert("RGBA")
            alpha = cutout.getchannel("A")
            if alpha.getextrema()[0] == 255 or alpha.getbbox() is None:
                raise ValueError(f"Máscara vazia ou totalmente opaca: {source}")
            with destination.open("xb") as handle:
                cutout.save(handle, format="PNG", optimize=True)
            transparent = sum(alpha.histogram()[:16]) / (alpha.width * alpha.height)
            print(f"{destination}: {cutout.width}x{cutout.height}, {destination.stat().st_size // 1024} KiB, fundo transparente {transparent:.1%}, {time.monotonic() - start:.1f}s", flush=True)


if __name__ == "__main__":
    try:
        main()
    except (OSError, ValueError) as error:
        print(error, file=sys.stderr)
        sys.exit(1)
