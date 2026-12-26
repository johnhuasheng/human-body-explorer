import { Vector3 } from "three";
const direction = new Vector3(0, 0, 1),
  subscribers = new Set<(v: Vector3) => void>();
export function publishDirection(v: Vector3) {
  if (v.distanceToSquared(direction) < 0.000008) return;
  direction.copy(v);
  for (const fn of subscribers) fn(direction);
}
export function followDirection(fn: (v: Vector3) => void) {
  subscribers.add(fn);
  fn(direction);
  return () => {
    subscribers.delete(fn);
  };
}
