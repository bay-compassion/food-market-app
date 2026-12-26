# /// script
# requires-python = ">=3.12"
# dependencies = [
#   "fonttools[woff]",
#   "manifold3d==3.1.*",
#   "numpy",
#   "pillow",
#   "segno",
#   "shapely",
#   "svgelements",
#   "trimesh",
#   "uharfbuzz",
#   "zxing-cpp",
# ]
# ///
"""Build the check-in desk "Tap Here" placard, with an NFC sticker sealed between two halves.

    uv run signage/tap-placard/build.py

Writes `tap-placard-front.3mf`, `tap-placard-back.3mf`, and `tap-placard-preview.png` next to this
file. See README.md.

The face is the QR placard's (`../check-in-placard/build.py`) with the code swapped for an NFC icon
and "Tap Here", and the halves add up to the QR placard's thickness, so its feet fit this sign too.
Both halves are modeled as printed: the front face-down with peg holes opening upward, the back with
its pegs and tag recess up. Turning the back over about the vertical axis puts it on the front.
"""

import cmath
import importlib.util
import tempfile
from pathlib import Path

import manifold3d as m3d
from PIL import Image, ImageDraw
from shapely import affinity
from shapely.geometry import LineString, Point
from shapely.ops import unary_union

HERE = Path(__file__).resolve().parent


def load_placard():
	spec = importlib.util.spec_from_file_location('placard', HERE.parent / 'check-in-placard/build.py')
	module = importlib.util.module_from_spec(spec)
	spec.loader.exec_module(module)
	return module


placard = load_placard()
W = placard.W

CALL = 'Tap Here'
CALL_CAP = 14.0
ICON_SIZE = 58.0  # height
ICON_GAP = 11.0  # icon to the text under it
# The NFC mark, an N running into two waves: centerlines in a 448-unit grid, y down. Each arc is
# given by its start, a point it passes through, and its end.
ICON_STROKE = 37.0
ICON_N = (((86, 272), (75.5, 223), (86, 175)), ((207, 284), (223.5, 224), (206, 164)))
ICON_WAVES = (((262, 114), (298, 224), (262, 334)), ((318, 64), (372.5, 224), (318, 384)))

# Halves (mm). Keep z values on the 0.2 mm layer grid.
FRONT_T = 1.6
BACK_T = round(placard.THICKNESS - FRONT_T, 2)
TAG_D = 25.0
RECESS_D, RECESS_DEPTH = TAG_D + 0.8, 0.2
PEG_D, PEG_H = 3.0, 0.8
HOLE_D, HOLE_DEPTH = 3.4, 1.0
PEG_SIDE = 7.5  # peg centers from the left and right edges
PEG_TOP, PEG_BOTTOM = 7.5, 15.0  # unequal, so the back can't go on upside down
METAL_CLEARANCE = 15.0  # tag to the logo, which prints in a metallic filament


def arc(start, through, end, steps=48):
	"""Points along the circular arc from start to end that passes through a third point."""
	a, b, c = (complex(*p) for p in (start, through, end))
	w = (c - a) / (b - a)
	center = (b - a) * (w - abs(w) ** 2) / (2j * w.imag) + a
	spoke = a - center
	sweep = cmath.phase((b - center) / spoke) + cmath.phase((c - center) / (b - center))
	points = (center + spoke * cmath.exp(1j * sweep * i / steps) for i in range(steps + 1))
	return [(p.real, p.imag) for p in points]


def nfc_icon():
	"""The icon in its own grid, y down."""
	left, right = ICON_N
	strokes = [arc(*left) + arc(*right), *(arc(*wave) for wave in ICON_WAVES)]
	return unary_union([LineString(s).buffer(ICON_STROKE / 2, quad_segs=24) for s in strokes])


def layout_sign():
	"""The QR placard's layout with the code replaced. y-down sign space, like the original."""
	h, plate, artwork = placard.layout_sign()
	del artwork['qr']
	top = unary_union([artwork['icon'], artwork['wordmark']]).bounds[3]
	bottom = artwork['title'].bounds[1]

	call = affinity.scale(
		placard.text_shape(CALL, placard.TITLE_FONT, CALL_CAP), 1, -1, origin=(0, 0)
	).simplify(0.01)
	icon = nfc_icon()
	minx, miny, maxx, maxy = icon.bounds
	s = ICON_SIZE / (maxy - miny)
	icon = affinity.scale(affinity.translate(icon, -minx, -miny), s, s, origin=(0, 0)).simplify(0.01)

	# center on the baseline, not the descender, so the "p" doesn't push everything up
	y = top + (bottom - top - ICON_SIZE - ICON_GAP - CALL_CAP) / 2
	x0, _, x1, _ = call.bounds
	artwork['nfc'] = affinity.translate(icon, (W - s * (maxx - minx)) / 2, y)
	artwork['call'] = affinity.translate(call, (W - x0 - x1) / 2, y + ICON_SIZE + ICON_GAP + CALL_CAP)

	tag = Point(W / 2, y + ICON_SIZE / 2).buffer(RECESS_D / 2, quad_segs=32)
	names = list(artwork)
	for i, a in enumerate(names):
		assert plate.contains(artwork[a]), f'{a} runs off the plate'
		for b in names[i + 1 :]:
			assert artwork[a].distance(artwork[b]) > 1, f'{a} crowds {b}'
	assert tag.distance(artwork['icon']) > METAL_CLEARANCE, 'the tag is too close to the metallic logo'
	pegs = pegs_2d(h, HOLE_D)
	for name, g in artwork.items():
		assert pegs.distance(g) > 1, f'a peg hole sits over {name}'
	assert plate.buffer(-2).contains(pegs) and pegs.distance(tag) > 2
	return h, plate, artwork, tag


def pegs_2d(h, d):
	return unary_union(
		[
			Point(x, y).buffer(d / 2, quad_segs=24)
			for x in (PEG_SIDE, W - PEG_SIDE)
			for y in (PEG_TOP, h - PEG_BOTTOM)
		]
	)


def build_halves(h, plate, artwork, tag):
	def solid(g, z0, z1):
		"""Extrude y-down sign geometry in the placard's face-down print space."""
		contours = [
			[(W - x, h - y) for x, y in ring.coords[:-1]]
			for p in placard.polys(g)
			for ring in (p.exterior, *p.interiors)
		]
		section = m3d.CrossSection(contours, m3d.FillRule.EvenOdd)
		return m3d.Manifold.extrude(section, z1 - z0).translate([0, 0, z0])

	for z in (FRONT_T, BACK_T, RECESS_DEPTH, PEG_H, HOLE_DEPTH):
		assert abs(z / 0.2 - round(z / 0.2)) < 1e-6, f'{z} is off the layer grid'
	assert PEG_H < HOLE_DEPTH <= FRONT_T - placard.INLAY_DEPTH, 'peg holes reach the artwork'

	front = placard.build_parts(h, plate, artwork)
	front['body'] = front['body'].trim_by_plane([0, 0, -1], -FRONT_T) - solid(
		pegs_2d(h, HOLE_D), FRONT_T - HOLE_DEPTH, FRONT_T + 1
	)
	# The back is symmetric left to right, so the same x works on both halves.
	back = (
		solid(plate, 0, BACK_T)
		- solid(tag, BACK_T - RECESS_DEPTH, BACK_T + 1)
		+ solid(pegs_2d(h, PEG_D), BACK_T - 0.2, BACK_T + PEG_H)
	)
	check_fit(front, back)
	return front, back


def check_fit(front, back):
	"""Assemble the halves and check that they close without colliding."""
	total = m3d.Manifold.batch_boolean(list(front.values()), m3d.OpType.Add)
	mated = back.rotate([0, 180, 0]).translate([W, 0, FRONT_T + BACK_T])
	assert (total ^ mated).volume() < 1e-2, 'the halves collide'
	upside_down = back.rotate([0, 180, 0]).rotate([0, 0, 180])
	upside_down = upside_down.translate([0, back.bounding_box()[4], FRONT_T + BACK_T])
	assert (total ^ upside_down).volume() > 1, 'the back also fits upside down'
	z0, z1 = (total + mated).bounding_box()[2::3]
	assert abs(z1 - z0 - placard.THICKNESS) < 1e-3, "the sign no longer fits the QR placard's feet"
	print(f'Halves fit: {FRONT_T} + {BACK_T} = {z1 - z0:.1f} mm')


def render(h, front, back, out_file):
	"""The printed face, then the two mating faces, all drawn from slices of the meshes."""
	px, gap = 8, 6
	img = Image.new('RGB', (int((3 * W + 4 * gap) * px), int((h + 2 * gap) * px)), '#8A8F94')

	def paint(man, z, colour, column, from_below):
		mask = Image.new('L', img.size, 0)
		draw = ImageDraw.Draw(mask)
		x0 = gap + column * (W + gap)

		def ring(coords):
			return [((x0 + (W - x if from_below else x)) * px, (gap + h - y) * px) for x, y in coords]

		for p in placard.polys(placard.even_odd(man.slice(z).to_polygons())):
			draw.polygon(ring(p.exterior.coords), fill=255)
			for i in p.interiors:
				draw.polygon(ring(i.coords), fill=0)
		img.paste(colour, mask=mask)

	for name, man in front.items():
		colour = {'body': '#FFFFFF', 'icon': placard.LOGO_TEAL}.get(name, '#000000')
		paint(man, placard.INLAY_DEPTH / 2, colour, 0, True)
	for column, man, surface, depth, height in (
		(1, front['body'], FRONT_T, HOLE_DEPTH, 0),
		(2, back, BACK_T, RECESS_DEPTH, PEG_H),
	):
		paint(man, surface - depth - 0.1, '#9AA3AB', column, False)
		paint(man, surface - 0.1, '#FFFFFF', column, False)
		if height:
			paint(man, surface + height / 2, '#3F6FB5', column, False)
	img.resize((img.width // 2, img.height // 2), Image.LANCZOS).save(out_file)


def export(parts, out_file):
	with tempfile.TemporaryDirectory() as tmp:
		work = Path(tmp)
		stl_files = {}
		for name, man in parts.items():
			stl_files[name] = work / f'{out_file.stem}-{name}.stl'
			placard.to_trimesh(man).export(stl_files[name])
		placard.export_project(stl_files, work, out_file)
	print(f'Wrote {out_file}')


def main():
	h, plate, artwork, tag = layout_sign()
	front, back = build_halves(h, plate, artwork, tag)
	render(h, front, back, HERE / 'tap-placard-preview.png')
	if not placard.BAMBU_STUDIO.exists():
		raise SystemExit(f'Bambu Studio not found at {placard.BAMBU_STUDIO}; set BAMBU_STUDIO')
	export(front, HERE / 'tap-placard-front.3mf')
	export({'body': back}, HERE / 'tap-placard-back.3mf')


if __name__ == '__main__':
	main()
