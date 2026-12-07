import { describe, test, expect } from 'bun:test';
import { monotonePath, type Point } from '@/widgets/weather/curve';

const at = (ys: number[]): Point[] => ys.map((y, i) => ({ x: i * 10, y }));

// Each cubic segment as its four control points.
const segments = (path: string) => {
  const numbers = path.match(/-?[\d.]+/g)!.map(Number);
  const pairs: Point[] = [];
  for (let i = 0; i < numbers.length; i += 2) pairs.push({ x: numbers[i]!, y: numbers[i + 1]! });
  const result: Point[][] = [];
  for (let i = 0; i + 3 < pairs.length; i += 3) result.push(pairs.slice(i, i + 4));
  return result;
};

const bezier = ([p0, p1, p2, p3]: Point[], t: number) => {
  const u = 1 - t;
  return u ** 3 * p0!.y + 3 * u ** 2 * t * p1!.y + 3 * u * t ** 2 * p2!.y + t ** 3 * p3!.y;
};

describe('monotonePath', () => {
  test('nothing to draw without points', () => {
    expect(monotonePath([])).toBe('');
  });

  test('one or two points are a straight line', () => {
    expect(monotonePath(at([5]))).toBe('M0,5');
    expect(monotonePath(at([5, 8]))).toBe('M0,5 L10,8');
  });

  test('curves through every point', () => {
    const points = at([30, 12, 18, 50, 41]);
    const path = monotonePath(points);
    expect(path).toStartWith('M0,30 C');
    expect(segments(path).map((s) => s[3])).toEqual(points.slice(1));
  });

  test('never overshoots the points either side of a segment', () => {
    const ys = [30, 12, 12, 50, 41, 41.5, 90, 0, 3];
    segments(monotonePath(at(ys))).forEach((segment, i) => {
      const [low, high] = [Math.min(ys[i]!, ys[i + 1]!), Math.max(ys[i]!, ys[i + 1]!)];
      for (let t = 0; t <= 1; t += 0.05) {
        const y = bezier(segment, t);
        expect(y).toBeGreaterThanOrEqual(low - 0.01);
        expect(y).toBeLessThanOrEqual(high + 0.01);
      }
    });
  });

  test('a flat run stays flat', () => {
    const [, flat] = segments(monotonePath(at([10, 20, 20, 5])));
    expect(flat!.map((p) => p.y)).toEqual([20, 20, 20, 20]);
  });

  test('bends rather than drawing straight lines', () => {
    expect(segments(monotonePath(at([0, 10, 40]))).some(([p0, p1, , p3]) => p1!.y !== p0!.y + (p3!.y - p0!.y) / 3)).toBe(true);
  });
});
