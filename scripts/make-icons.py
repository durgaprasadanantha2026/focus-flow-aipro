from PIL import Image, ImageDraw

def make(size, path, maskable=False):
    scale = 4
    s = size * scale
    img = Image.new("RGBA", (s, s), (0, 0, 0, 0))
    d = ImageDraw.Draw(img)
    # Diagonal brand gradient, drawn row by row.
    for y in range(s):
        for_x = y / (s - 1)
        r = int(52 + (129 - 52) * for_x)
        g = int(211 + (140 - 211) * for_x)
        b = int(153 + (248 - 153) * for_x)
        d.line([(0, y), (s, y)], fill=(r, g, b, 255))
    # Rounded square mask.
    radius = 0 if maskable else int(s * 0.22)
    mask = Image.new("L", (s, s), 0)
    ImageDraw.Draw(mask).rounded_rectangle([0, 0, s - 1, s - 1], radius=radius, fill=255)
    out = Image.new("RGBA", (s, s), (0, 0, 0, 0))
    out.paste(img, (0, 0), mask)
    d = ImageDraw.Draw(out)
    c = s / 2
    ring = s * 0.258
    d.ellipse([c - ring, c - ring, c + ring, c + ring], outline=(255, 255, 255, 255), width=int(s * 0.031))
    d.text((c, c), "FF", fill=(255, 255, 255, 255), font=None, anchor="mm")
    out = out.resize((size, size), Image.LANCZOS)
    out.save(path)
    print("wrote", path, size)

make(192, "public/icon-192.png")
make(512, "public/icon-512.png")
make(512, "public/icon-maskable-512.png", maskable=True)
