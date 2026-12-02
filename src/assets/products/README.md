Put Nooma's product photos here (jpg, png, webp or avif), named after the
product code from src/data/products.ts:

  PJ001.png        → first photo (card, cart, product page)
  PJ001-2.png      → more photos of the same product, in number order
  PJ012@girls.png  → the photo shown for that product in one collection
                     (here the girl alone in the girls' one); also in its gallery

Nothing else needs to change: the build picks them up by code. Until a
product has a photo, its code is shown where the photo goes.

The drawings are shown cut out (no page background) so the figure stands on
the coloured tag. To cut one out:

  rembg i -m isnet-anime -om drawing.jpg mask.png     # matte (pip install "rembg[cpu]")
  node tools/cutout.mjs drawing.jpg mask.png PJ004    # → src/assets/products/PJ004.png

(Run rembg with NUMBA_DISABLE_JIT=1 on Windows, or numba's cache path is too long.)
