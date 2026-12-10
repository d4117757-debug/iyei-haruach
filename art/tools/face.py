# טיוטה – לא סופי
# דיוקן של יריב: הופך רקע ירוק לשקוף וחותך ריבוע סביב הראש.
# שימוש: python face.py <קובץ מקור> <קובץ יעד PNG> [מרכז-x מרכז-y צלע, כחלק מרוחב התמונה] [גודל]
import sys
import numpy as np
from PIL import Image

src, dst = sys.argv[1], sys.argv[2]
cx, cy, side = (float(v) for v in (sys.argv[3:6] if len(sys.argv) > 5 else (0.5, 0.39, 0.66)))
size = int(sys.argv[6]) if len(sys.argv) > 6 else 160
im = np.asarray(Image.open(src).convert('RGB')).astype(np.float32)
r, g, b = im[..., 0], im[..., 1], im[..., 2]
spill = g - np.maximum(r, b)
alpha = np.clip(1 - (spill - 25) / 55, 0, 1)
g2 = np.minimum(g, np.maximum(r, b) + 12)
img = Image.fromarray(np.dstack([r, g2, b, alpha * 255]).clip(0, 255).astype(np.uint8), 'RGBA')
w = img.width
half = side * w / 2
box = tuple(int(round(v)) for v in (cx * w - half, cy * w - half, cx * w + half, cy * w + half))
img = img.crop(box).resize((size, size), Image.LANCZOS)
img.save(dst, 'PNG', optimize=True)
print(dst, img.size)
