import os
import sys

SCRIPT_DIR = os.path.dirname(os.path.abspath(__file__))
if SCRIPT_DIR not in sys.path:
    sys.path.insert(0, SCRIPT_DIR)

from build_chibi_character import build_chibi_character
from build_teddy_bears import build_teddy_bears
from build_party_props import build_party_props

MODELS_DIR = os.path.abspath(os.path.join(SCRIPT_DIR, "..", "..", "public", "models"))


def main():
    os.makedirs(MODELS_DIR, exist_ok=True)
    build_chibi_character(os.path.join(MODELS_DIR, "chibi-khanhly.glb"))
    build_teddy_bears(os.path.join(MODELS_DIR, "teddy-bears.glb"))
    build_party_props(os.path.join(MODELS_DIR, "party-props.glb"))
    print("[Blender Build All] Successfully generated all 3 Draco-compressed GLB hero assets.")


if __name__ == "__main__":
    main()
