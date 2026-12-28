# The finished picture: the person in front of the harbor, out of focus, with a little of a painting.
import cv2, os, numpy as np
D = os.path.dirname(os.path.abspath(__file__)) + '/'
def s2l(x): return np.where(x <= .04045, x / 12.92, ((x + .055) / 1.055) ** 2.4)
def l2s(x): x = np.clip(x, 0, None); return np.where(x <= .0031308, x * 12.92, 1.055 * x ** (1 / 2.4) - .055)
def disc(r): k = int(np.ceil(r)); y, x = np.mgrid[-k:k + 1, -k:k + 1]; m = np.clip(r + .5 - np.hypot(x, y), 0, 1).astype(np.float32); return m / m.sum()
def kuwahara(img, r=3, a=.0):                                                     # flattens small noise and keeps the edges, as a brush would
    f = img.astype(np.float32); g = cv2.cvtColor(np.clip(f, 0, 1), cv2.COLOR_BGR2GRAY); k = r + 1; best = None; num = 0; den = 0
    for sy in (0, 1):
        for sx in (0, 1):
            an = (r if sx else 0, r if sy else 0); m = cv2.blur(f, (k, k), anchor=an, borderType=cv2.BORDER_REFLECT); mg = cv2.blur(g, (k, k), anchor=an, borderType=cv2.BORDER_REFLECT); v = cv2.blur(g * g, (k, k), anchor=an, borderType=cv2.BORDER_REFLECT) - mg * mg; w = 1 / (np.maximum(v, 0) + 2e-5) ** 2.0; num = num + m * w[..., None]; den = den + w
    return num / den[..., None]
def finish(src, plate, out, crop=(0, 0, 1), blur=9, warm=(1, 1, 1), paint=.55, dim=1.0, size=None, wrap=.16, vig=.22, sat=1.0, sharp=.35, flip=False, lift=0):
    im = cv2.imread(src, cv2.IMREAD_UNCHANGED).astype(np.float32) / 255; n = im.shape[0]; a = im[..., 3:]; fg = s2l(im[..., :3])
    p = cv2.imread(D + f'plates/{plate}.webp') if isinstance(plate, str) else plate; h = p.shape[0]; x, y, z = crop; w = int(h * z); x0, y0 = int((h - w) * x), int((h - w) * y); p = p[y0:y0 + w, x0:x0 + w]; p = p[:, ::-1] if flip else p
    p = cv2.resize(p, (n, n), interpolation=cv2.INTER_AREA if w > n else cv2.INTER_CUBIC).astype(np.float32) / 255; q = s2l(p) ** 1.0; q = q * (1 + 1.6 * smooth(.75, 1, p.max(2, keepdims=True))); q = cv2.filter2D(q.astype(np.float32), -1, disc(blur * n / 512), borderType=cv2.BORDER_REFLECT); q = cv2.GaussianBlur(q, (0, 0), 1.4 * n / 512) * dim * np.array(warm[::-1], np.float32)
    c = fg * a + q * (1 - a); big = cv2.GaussianBlur(q, (0, 0), 16 * n / 512); edge = cv2.GaussianBlur(1 - a[..., 0], (0, 0), 7 * n / 512)[..., None] * a; c = c + big * edge * wrap; s = l2s(c).astype(np.float32)
    if paint: s = s * (1 - paint) + kuwahara(s, max(2, round(3 * n / 512))) * paint
    if sharp: b = cv2.GaussianBlur(s, (0, 0), 1.6 * n / 512); s = s + (s - b) * sharp
    yy, xx = np.mgrid[0:n, 0:n] / n - .5; s = s * (1 - vig * smooth(.32, .75, np.hypot(xx, yy)))[..., None]; g = s.mean(2, keepdims=True); s = g + (s - g) * sat; s = s + lift; s = np.clip(s, 0, 1)
    if size: s = cv2.resize(s, (size, size), interpolation=cv2.INTER_AREA)
    cv2.imwrite(out, (s * 255 + .5).astype(np.uint8)); return s
def smooth(a, b, x): t = np.clip((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t)
