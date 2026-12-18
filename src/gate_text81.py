"""Open-font gate text and four-character wall inscription for V8.1."""
import gzip
import json
from pathlib import Path

from fonts81 import face
from letters import glyph

DATA = Path(__file__).resolve().parents[1]/'data'
PLANS = ('baseline.gz', 'campus.json.gz', 'quads.gz')


def title(sx, sy, pitch):
    font = face('kai')
    return [[[[[x*sx+(i-1.5)*pitch, y*sy] for x,y in r] for r in rings], triangles]
            for i,char in enumerate('福州大学')
            for rings,triangles in glyph(char, font)]


def wall():
    return title(274., 274., 274.)


def dump(obj):
    return json.dumps(obj, ensure_ascii=False, separators=(',', ':')).encode()


def outputs():
    font = face('kai')
    gate = {ch:glyph(ch,font) for ch in '明德至诚博学远志'}
    # The historic mesh keeps its old face. New standalone outlines are typeset.
    gate['logo'] = title(1.90, 2.16, 1.94)
    yield 'gate.json.gz',dump(gate)
    inscription = dump(wall())
    for name in PLANS:
        raw = gzip.decompress((DATA/name).read_bytes())
        doc = json.loads(raw)
        start = raw.index(b'"inscription":')+len(b'"inscription":')
        end = raw.index(b',"streetlights":',start)
        if json.loads(raw[start:end]) != doc['inscription']:
            raise ValueError('Unexpected plan serialization: '+name)
        yield name,raw[:start]+inscription+raw[end:]


if __name__=='__main__':
    for name,raw in list(outputs()):
        (DATA/name).write_bytes(gzip.compress(raw,mtime=0))
        print(name,'typeset')
