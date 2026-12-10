# הופך רקע ירוק (#00FF00) לשקוף, מסיר ריח ירוק מהקצוות, חותך לתיבה ומכווץ.
# שימוש: python cutout.py <קובץ מקור> <קובץ יעד PNG> [גודל מקסימלי]
import sys
import numpy as np
from PIL import Image

src, dst = sys.argv[1], sys.argv[2]
size = int(sys.argv[3]) if len(sys.argv) > 3 else 512
im = np.asarray(Image.open(src).convert('RGB')).astype(np.float32)
r, g, b = im[..., 0], im[..., 1], im[..., 2]
spill = g - np.maximum(r, b)            # כמה ירוק מעבר לאדום וכחול
alpha = np.clip(1 - (spill - 25) / 55, 0, 1)   # 0 = רקע, 1 = חפץ
g2 = np.minimum(g, np.maximum(r, b) + 12)      # הורדת ריח ירוק בקצוות החפץ
out = np.dstack([r, g2, b, alpha * 255]).clip(0, 255).astype(np.uint8)
img = Image.fromarray(out, 'RGBA')
box = img.getchannel('A').point(lambda v: 255 if v > 20 else 0).getbbox()
if box:
    pad = 8
    box = (max(box[0]-pad, 0), max(box[1]-pad, 0), min(box[2]+pad, img.width), min(box[3]+pad, img.height))
    img = img.crop(box)
img.thumbnail((size, size), Image.LANCZOS)
img.save(dst, 'PNG', optimize=True)
print(dst, img.size)
