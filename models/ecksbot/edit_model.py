"""Lossless editable form of the public model and guide. GPL-3.0."""
from pathlib import Path
import gzip,json,struct,sys

here=Path(__file__).resolve().parent


def unpack():
    raw=gzip.decompress((here/'model.glb.gz').read_bytes())
    n=20+struct.unpack_from('<I',raw,12)[0]
    g=json.loads(raw[20:n])
    g['buffers'][0]['uri']='mesh.bin'
    (here/'mesh.bin').write_bytes(raw[n+8:])
    (here/'machine.gltf').write_text(json.dumps(g,indent=2))
    (here/'timeline.json').write_bytes(gzip.decompress((here/'timeline.json.gz').read_bytes()))


def pack():
    g=json.loads((here/'machine.gltf').read_bytes())
    assert g['buffers'][0].pop('uri')=='mesh.bin'
    b=(here/'mesh.bin').read_bytes()
    assert len(b)==g['buffers'][0]['byteLength']
    header=json.dumps(g,separators=(',',':'),allow_nan=False).encode()
    header+=b' '*(-len(header)%4)
    raw=struct.pack('<4sIII4s',b'glTF',2,28+len(header)+len(b),len(header),b'JSON')+header+struct.pack('<I4s',len(b),b'BIN\0')+b
    (here/'model.glb.gz').write_bytes(gzip.compress(raw,mtime=0))
    (here/'timeline.json.gz').write_bytes(gzip.compress((here/'timeline.json').read_bytes(),mtime=0))


if __name__=='__main__':
    if sys.argv[1:]==['unpack']:unpack()
    elif sys.argv[1:]==['pack']:pack()
    else:raise SystemExit('edit_model.py unpack | pack')
