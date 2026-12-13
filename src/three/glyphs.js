import * as THREE from 'three';
import * as opentype from 'opentype.js';
import alluraUrl from '@fontsource/allura/files/allura-latin-400-normal.woff?url';
import bodoniUrl from '@fontsource/bodoni-moda/files/bodoni-moda-latin-500-normal.woff?url';

/** Real outline geometry from the actual typefaces → true 3D, metallic letters. */
export async function loadGlyphFonts() {
  const get = async (u) => opentype.parse(await (await fetch(u)).arrayBuffer());
  const [script, display] = await Promise.all([get(alluraUrl), get(bodoniUrl)]);
  return { script, display };
}

function toShapes(path) {
  const sp = new THREE.ShapePath();
  for (const c of path.commands) {
    if (c.type === 'M') sp.moveTo(c.x, -c.y);
    else if (c.type === 'L') sp.lineTo(c.x, -c.y);
    else if (c.type === 'Q') sp.quadraticCurveTo(c.x1, -c.y1, c.x, -c.y);
    else if (c.type === 'C') sp.bezierCurveTo(c.x1, -c.y1, c.x2, -c.y2, c.x, -c.y);
    else if (c.type === 'Z') sp.currentPath?.closePath();
  }
  return sp.toShapes();
}

/**
 * @param font opentype font
 * @param opts.depth extrusion (em units) · opts.bevel bevel (em units)
 * @param opts.centerY centre vertically on the bounding box (otherwise keeps the baseline at y=0)
 */
export function textGeometry(font, text, { depth = 0.04, bevel = 0.006, segs = 8, centerY = false, tracking = 0 } = {}) {
  const path = font.getPath(text, 0, 0, 1, { kerning: true, letterSpacing: tracking });
  const shapes = toShapes(path);
  const g = new THREE.ExtrudeGeometry(shapes, {
    depth, curveSegments: segs, bevelEnabled: bevel > 0, bevelThickness: bevel, bevelSize: bevel * 0.7, bevelSegments: 2,
  });
  g.computeBoundingBox();
  const b = g.boundingBox;
  g.translate(-(b.min.x + b.max.x) / 2, centerY ? -(b.min.y + b.max.y) / 2 : 0, -depth / 2);
  g.computeBoundingBox();
  return { geometry: g, width: b.max.x - b.min.x, height: b.max.y - b.min.y, minY: b.min.y, maxY: b.max.y };
}
