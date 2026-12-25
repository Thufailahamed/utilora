"""Compress TTF files to WOFF2 without changing outlines, names or glyphs.

Usage: python -I woff2.py jobs.json   (a list of [input, output] pairs)
"""
import json
import os
import sys
from concurrent.futures import ProcessPoolExecutor

from fontTools.ttLib import TTFont


def convert(job):
    source, target = job
    try:
        font = TTFont(source, lazy=False)
        # Reading these tables proves the file is a usable font.
        glyphs = len(font.getGlyphOrder())
        cmap = len(font.getBestCmap() or {})
        if not glyphs or not cmap:
            return [target, "no glyphs"]
        font.flavor = "woff2"
        font.save(target + ".part")
        os.replace(target + ".part", target)
        return [target, None]
    except Exception as error:  # a bad file must not stop the batch
        return [target, type(error).__name__]


if __name__ == "__main__":
    with open(sys.argv[1]) as handle:
        jobs = json.load(handle)
    with ProcessPoolExecutor(4) as workers:
        print(json.dumps(list(workers.map(convert, jobs, chunksize=4))))
