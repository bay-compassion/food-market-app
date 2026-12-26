# Tap Here Placard

A 3D-printed sign with an NFC sticker sealed inside. It matches the
[QR placard](../check-in-placard/README.md), with an NFC icon and "Tap Here" where the code was. It
prints as two halves that glue together around the sticker, so the print never pauses.

![The printed face, the front's inner side, and the back's inner side](tap-placard-preview.png)

| File                      | What It Is                                                       |
| ------------------------- | ---------------------------------------------------------------- |
| `tap-placard-front.3mf`   | Bambu Studio project for the front half: 1.6 mm, three filaments |
| `tap-placard-back.3mf`    | Bambu Studio project for the back half: 1.4 mm, all white        |
| `tap-placard-preview.png` | The face and both inner sides, rendered from the models          |
| `build.py`                | Regenerates all three                                            |

The halves add up to 3 mm, the same as the QR placard, so the sign stands in the same feet: print
[`placard-foot.stl`](../check-in-placard/placard-foot.stl) twice.

## Printing

Use the printer, plate, and filament slots listed for the
[QR placard](../check-in-placard/README.md#printing). Bambu Studio estimates an hour and 38 g for
the front, and half an hour and 30 g for the back. Print both the way they open: the front lies
face-down with its peg holes up, and the back has its pegs and round recess up. Neither needs
supports.

Keep metallic and carbon-fiber filament away from the sticker, since it can block NFC. The logo is
the only metallic part, and it sits well clear.

## Assembly

1. Press a 25 mm NFC sticker flat into the back's recess. Use an ordinary sticker, not an on-metal
   one, which is thicker than the recess.
2. Run a thin bead of super glue around the back, away from the sticker. The pegs only line the
   halves up; the glue holds them.
3. Lay the front on so the pegs go into its holes, and clamp it flat until the glue sets. The lower
   pegs sit farther from the edge than the upper ones, so the back only fits one way up.
4. Write the link to the sticker. With the `developer` role, open **Dev Mode** in the app's admin
   area in Chrome on an Android phone and use **Write an NFC Tag**. Browsers on an iPhone can't
   write tags, so use an app such as NFC Tools there. It reads and writes through the plastic.
5. Test it on an iPhone and an Android phone. The app leaves the tag unlocked. To stop anyone
   rewriting it, lock it with an app such as NFC Tools once it works; that can't be undone.

The QR placard's link, `https://go.thebaycompassion.org/food-market/placard`, works here too, but
taps then count together with scans. To count them apart, add a new short link in the redirector
first.

## Rebuilding

```bash
uv run signage/tap-placard/build.py
```

The layout, logo, and title come from `../check-in-placard/build.py`, so a change there changes this
sign too. The script fails if the halves collide, if the back would fit upside down, or if the sign
would no longer fit the feet.
