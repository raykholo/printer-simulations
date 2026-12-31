// A trilinear average of equal-length curves can be shorter. Restore
// the cut length by scaling the bow about the line joining the boots.
// Leave the first and last segments alone to preserve the exit angles.
export function fitLength(points, length) {
  const last = points.length - 1;
  const arc = () => points.slice(1).reduce((s, p, i) => s + p.distanceTo(points[i]), 0);
  if (Math.abs(arc() - length) < .5) return points;
  const base = points.map((p, i) => i <= 1 || i >= last - 1 ? p.clone() :
    points[1].clone().lerp(points[last - 1], (i - 1) / (last - 2)));
  const bow = points.map((p, i) => p.clone().sub(base[i]));
  let low = 0, high = 2;
  for (let j = 0; j < 16; j++) {
    const scale = (low + high) / 2;
    for (let i = 2; i < last - 1; i++) points[i].copy(base[i]).addScaledVector(bow[i], scale);
    if (arc() < length) low = scale;
    else high = scale;
  }
  return points;
}
