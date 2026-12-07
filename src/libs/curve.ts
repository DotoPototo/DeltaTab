export interface Point {
  x: number;
  y: number;
}

const round = (n: number) => Math.round(n * 100) / 100;
const sign = (n: number) => (n < 0 ? -1 : 1);

// Fritsch–Carlson tangents, as d3's curveMonotoneX: zero at a peak or trough, never steep enough to overshoot a point.
const tangents = (points: Point[]) => {
  const secants = points.slice(1).map((p, i) => (p.y - points[i]!.y) / (p.x - points[i]!.x));
  const inner = secants.slice(1).map((s1, i) => {
    const s0 = secants[i]!;
    const h0 = points[i + 1]!.x - points[i]!.x;
    const h1 = points[i + 2]!.x - points[i + 1]!.x;
    const blend = (s0 * h1 + s1 * h0) / (h0 + h1);
    return (sign(s0) + sign(s1)) * Math.min(Math.abs(s0), Math.abs(s1), Math.abs(blend) / 2) || 0;
  });
  const end = (secant: number, neighbour: number) => (3 * secant - neighbour) / 2;
  return [end(secants[0]!, inner[0]!), ...inner, end(secants.at(-1)!, inner.at(-1)!)];
};

// `points` must be ordered by x.
export const monotonePath = (points: Point[]) => {
  const [start] = points;
  if (!start) return '';
  const moveTo = `M${round(start.x)},${round(start.y)}`;
  if (points.length < 3) return [moveTo, ...points.slice(1).map((p) => `L${round(p.x)},${round(p.y)}`)].join(' ');

  const m = tangents(points);
  const curves = points.slice(1).map((p, i) => {
    const prev = points[i]!;
    const third = (p.x - prev.x) / 3;
    return `C${round(prev.x + third)},${round(prev.y + m[i]! * third)} ${round(p.x - third)},${round(p.y - m[i + 1]! * third)} ${round(p.x)},${round(p.y)}`;
  });
  return [moveTo, ...curves].join(' ');
};
