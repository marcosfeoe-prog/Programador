"""Contêiner binário do jogo: 'BCM1' + tamanho do cabeçalho + JSON + arrays alinhados em 4 bytes."""
import json, struct, numpy as np
TY = {'int8': 'i8', 'uint8': 'u8', 'int16': 'i16', 'uint16': 'u16', 'int32': 'i32', 'uint32': 'u32', 'float32': 'f32'}
def salvar(path, meta, arrays):
    o = 0; L = []; B = []
    for k, a in arrays.items():
        a = np.ascontiguousarray(a); b = a.tobytes(); L.append([k, TY[a.dtype.name], o, a.size]); b += b'\0' * (-len(b) % 4); o += len(b); B.append(b)
    h = json.dumps({'meta': meta, 'arrays': L}, separators=(',', ':'), ensure_ascii=False).encode(); h += b' ' * (-len(h) % 4); open(path, 'wb').write(b'BCM1' + struct.pack('<I', len(h)) + h + b''.join(B))
