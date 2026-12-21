export type Point = readonly [x: number, y: number]

/** Spezzata in pixel reali, così il tratteggio che la disegna ha velocità costante. */
export const toPath = (points: Point[]) => 'M' + points.map(([x, y]) => `${x} ${y}`).join(' L')

export const lengthOf = (points: Point[]) =>
  points.slice(1).reduce((sum, [x, y], i) => sum + Math.hypot(x - points[i][0], y - points[i][1]), 0)
