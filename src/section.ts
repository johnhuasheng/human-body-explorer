import { ShapeUtils, Vector2 } from "three";
// Close only unambiguous intersection loops. Open or branching contours keep their line rendering.
export function sectionTriangles(points: number[], axis: number): number[] {
  type Node = { p: number[]; neighbours: Set<string> };
  const nodes = new Map<string, Node>(),
    key = (p: number[]) => p.map((v) => Math.round(v * 1e6)).join(",");
  for (let i = 0; i < points.length; i += 6) {
    const a = points.slice(i, i + 3),
      b = points.slice(i + 3, i + 6),
      ka = key(a),
      kb = key(b);
    if (ka === kb) continue;
    for (const [k, p, other] of [
      [ka, a, kb],
      [kb, b, ka],
    ] as [string, number[], string][]) {
      if (!nodes.has(k)) nodes.set(k, { p, neighbours: new Set() });
      nodes.get(k)!.neighbours.add(other);
    }
  }
  const visited = new Set<string>(),
    axes = [0, 1, 2].filter((i) => i !== axis);
  type Ring = {
    xy: Vector2[];
    p: number[][];
    area: number;
    parent: number;
    depth: number;
  };
  const rings: Ring[] = [];
  for (const start of nodes.keys()) {
    if (visited.has(start)) continue;
    let k = start,
      prev = "";
    const vertices: number[][] = [];
    while (!visited.has(k)) {
      visited.add(k);
      const node = nodes.get(k)!;
      if (node.neighbours.size !== 2) {
        k = "";
        break;
      }
      vertices.push(node.p);
      const next = [...node.neighbours].find((v) => v !== prev)!;
      prev = k;
      k = next;
    }
    if (k !== start || vertices.length < 3) continue;
    const xy = vertices.map((p) => new Vector2(p[axes[0]], p[axes[1]])),
      area = Math.abs(ShapeUtils.area(xy));
    if (area > 1e-12)
      rings.push({ xy, p: vertices, area, parent: -1, depth: 0 });
  }
  rings.sort((a, b) => b.area - a.area);
  function contains(r: Vector2[], p: Vector2) {
    let inside = false;
    for (let i = 0, j = r.length - 1; i < r.length; j = i++) {
      const a = r[i],
        b = r[j];
      if (
        a.y > p.y !== b.y > p.y &&
        p.x < ((b.x - a.x) * (p.y - a.y)) / (b.y - a.y) + a.x
      )
        inside = !inside;
    }
    return inside;
  }
  for (let i = 0; i < rings.length; i++) {
    for (let j = i - 1; j >= 0; j--) {
      if (contains(rings[j].xy, rings[i].xy[0])) {
        rings[i].parent = j;
        rings[i].depth = rings[j].depth + 1;
        break;
      }
    }
  }
  const output: number[] = [];
  for (let i = 0; i < rings.length; i++) {
    const r = rings[i];
    if (r.depth % 2) continue;
    const holes = rings.filter((h) => h.parent === i),
      vertices = [...r.p, ...holes.flatMap((h) => h.p)];
    for (const face of ShapeUtils.triangulateShape(
      r.xy,
      holes.map((h) => h.xy),
    )) {
      for (const n of face) output.push(...vertices[n]);
    }
  }
  return output;
}
