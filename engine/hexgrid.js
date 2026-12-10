// גאומטריה של לוח משושים (קודקוד למעלה): משושים, צמתים (מקומות ליישוב) וקצוות (דרך/ספינה).
// הטופולוגיה תלויה רק בקואורדינטות ולא בסוג השטח, ולכן תתאים גם למפות ערפל.
const S3 = Math.sqrt(3);
export const hexId = (q, r) => `${q},${r}`;
export const hexCenter = (q, r) => ({ x: S3 * (q + r / 2), y: 1.5 * r });
// שכן i נמצא מעבר לקצה שבין פינה i לפינה i+1
export const DIRS = [[1, -1], [1, 0], [0, 1], [-1, 1], [-1, 0], [0, -1]];

function corners(q, r) {
  return [
    `${q},${r},N`, `${q + 1},${r - 1},S`, `${q},${r + 1},N`,
    `${q},${r},S`, `${q - 1},${r + 1},N`, `${q},${r - 1},S`,
  ];
}
const OFFSETS = [[0, -1], [S3 / 2, -0.5], [S3 / 2, 0.5], [0, 1], [-S3 / 2, 0.5], [-S3 / 2, -0.5]];
export const edgeId = (a, b) => (a < b ? `${a}|${b}` : `${b}|${a}`);

export function buildTopology(hexes) {
  const topo = { hexes: {}, vertices: {}, edges: {} };
  for (const { q, r } of hexes) {
    const id = hexId(q, r);
    const c = hexCenter(q, r);
    const vs = corners(q, r);
    const es = vs.map((v, i) => edgeId(v, vs[(i + 1) % 6]));
    topo.hexes[id] = {
      id, q, r, ...c, vertices: vs, edges: es,
      neighbors: DIRS.map(([dq, dr]) => hexId(q + dq, r + dr)),
    };
    vs.forEach((v, i) => {
      const vert = (topo.vertices[v] ??= {
        id: v, x: c.x + OFFSETS[i][0], y: c.y + OFFSETS[i][1], hexes: [], edges: [], adj: [],
      });
      vert.hexes.push(id);
    });
    es.forEach((e, i) => {
      const edge = (topo.edges[e] ??= { id: e, a: vs[i], b: vs[(i + 1) % 6], hexes: [] });
      edge.hexes.push(id);
    });
  }
  for (const e of Object.values(topo.edges)) {
    const a = topo.vertices[e.a], b = topo.vertices[e.b];
    a.edges.push(e.id); b.edges.push(e.id);
    a.adj.push(b.id); b.adj.push(a.id);
    e.x = (a.x + b.x) / 2; e.y = (a.y + b.y) / 2;
  }
  return topo;
}
export const otherEnd = (edge, v) => (edge.a === v ? edge.b : edge.a);
