"""Pinned CJK sources for optional signage rebuilds. No network or system-font fallback."""
import hashlib
import json
import os
from pathlib import Path

from PIL import ImageFont

NOTICES = Path(__file__).resolve().parents[1]/'licenses/fonts'


def face(key):
    entry = json.loads((NOTICES/'sources.json').read_text('utf8'))[key]
    notice = (NOTICES/entry['notice']).read_bytes()
    if hashlib.sha256(notice).hexdigest() != entry['notice_sha256']:
        raise ValueError('Unexpected font notice: ' + entry['notice'])
    var = 'FZU_FONT_' + key.upper()
    path = Path(os.getenv(var, '')).expanduser()
    if not path.is_file() or hashlib.sha256(path.read_bytes()).hexdigest() != entry['sha256']:
        raise ValueError('Set ' + var + ' to the pinned file from ' + entry['url'])
    return ImageFont.truetype(str(path), 512)
