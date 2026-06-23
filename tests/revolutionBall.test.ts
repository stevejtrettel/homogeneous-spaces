import { describe, it, expect } from 'vitest';
import { Vector3 } from 'three';
import { SpaceForm3 } from '../src/geometry/SpaceForm3';
import { RevolutionBall3, revolutionBallFrameScale } from '../src/models/RevolutionBall3';
import { near, vnear } from './helpers';

describe('RevolutionBall3 model', () => {
  const ys = [new Vector3(0.3, -0.2, 0.5), new Vector3(-0.6, 0.1, 0.4), new Vector3(0.2, 0.7, -0.3)];
  for (const k of [1, 0.5, -1, -0.5, 0]) {
    it(`k=${k}: unproject lands on the quadric and project∘unproject = id`, () => {
      const ball = new RevolutionBall3(new SpaceForm3(k));
      const G = ball.geometry;
      for (const y of ys) {
        const p = ball.unproject(y);
        vnear(G.normalize(p.clone()), p, 1e-9); // the recovered point is on the geometry
        vnear(ball.project(p), y, 1e-8); // and projects back to where it came from
        expect(ball.scaleAt(p)).toBeGreaterThan(0);
      }
    });
  }

  it('frameScale matches the demos’ formula and is continuous at k=0', () => {
    near(revolutionBallFrameScale(2), 1 / Math.sqrt(3), 1e-12);
    near(revolutionBallFrameScale(-1), 1.5 - 0.5 * Math.exp(-1), 1e-12);
    near(revolutionBallFrameScale(0), 1.0, 1e-9); // 1.5 − 0.5·e⁰ = 1.0, matching the k>0 branch's limit
  });
});
