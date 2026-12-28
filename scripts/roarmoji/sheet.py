# every film of a pack once more as one still picture, all its frames in it, 128 px each, ten in a row: what the window that shows
# thirty at once draws from (src/rxGrid.js). After enc.py, from the root of the repo: python3 scripts/roarmoji/sheet.py puffy chrome ...
import os, sys
import cv2, numpy as np
from multiprocessing import Pool
from PIL import Image
S, C, R = 128, 10, 'public/rx'

def go(job):
    cv2.setNumThreads(1)
    pack, name = job
    im = Image.open(f'{R}/{pack}/{name}')
    n = im.n_frames
    out = np.zeros(((n + C - 1) // C * S, C * S, 4), np.uint8)
    for f in range(n):
        im.seek(f)
        a = np.array(im.convert('RGBA')).astype(np.float32)
        al = a[..., 3:] / 255
        b = cv2.resize(np.dstack([a[..., :3] * al, al]), (S, S), interpolation=cv2.INTER_AREA)
        al = b[..., 3:]
        c = np.where(al > .02, b[..., :3] / np.maximum(al, 1e-3), 0)
        y, x = f // C * S, f % C * S
        out[y:y + S, x:x + S] = np.dstack([np.clip(c, 0, 255), al * 255]).round()
    os.makedirs(f'{R}/{pack}/s', exist_ok=True)
    Image.fromarray(out).save(f'{R}/{pack}/s/{name}', 'AVIF', quality=40, speed=7, max_threads=1)
    return os.path.getsize(f'{R}/{pack}/s/{name}')

if __name__ == '__main__':
    jobs = [(p, x) for p in sys.argv[1:] for x in sorted(os.listdir(f'{R}/{p}')) if x.endswith('.avif') and not os.path.exists(f'{R}/{p}/s/{x}')]
    print(len(jobs), sum(Pool(4).map(go, jobs, 1)) // 1024, 'KB')
