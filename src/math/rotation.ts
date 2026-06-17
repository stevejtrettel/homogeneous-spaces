import { Matrix3, Matrix4 } from 'three';

/**
 * Givens rotations — a rotation by `angle` in the (i, j) coordinate plane,
 * fixing the other axes. The building block for "rotation about the canonical
 * axis" used by surfaces of revolution and the `spin` animation.
 *
 * Elements are column-major (three.js): e[col*N + row].
 */
export function givens3(i: number, j: number, angle: number): Matrix3 {
  const c = Math.cos(angle);
  const s = Math.sin(angle);
  const m = new Matrix3();
  const e = m.elements;
  e[i * 3 + i] = c;
  e[j * 3 + j] = c;
  e[i * 3 + j] = s; // row j, col i
  e[j * 3 + i] = -s; // row i, col j
  return m;
}

export function givens4(i: number, j: number, angle: number): Matrix4 {
  const c = Math.cos(angle);
  const s = Math.sin(angle);
  const m = new Matrix4();
  const e = m.elements;
  e[i * 4 + i] = c;
  e[j * 4 + j] = c;
  e[i * 4 + j] = s;
  e[j * 4 + i] = -s;
  return m;
}
