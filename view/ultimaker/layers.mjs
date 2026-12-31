// Slider values are distances from build zero. The rectangles enclose all
// higher layers too, so the lowest Z bounds a whole single-axis move.
export function allowed(layers, hand, end=hand) {
  const boxes=layers?.[Math.floor(Math.min(hand.z,end.z)*10)]
  return !boxes?.some(([x,y,u,v])=>Math.max(hand.x,end.x)>=x && Math.min(hand.x,end.x)<=u &&
                                  Math.max(hand.y,end.y)>=y && Math.min(hand.y,end.y)<=v)
}
export function move(layers, hand, axis, value) {
  if(allowed(layers,hand,{...hand,[axis]:value})) hand[axis]=value
  return hand[axis]
}
