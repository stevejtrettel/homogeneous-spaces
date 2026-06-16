/**
 * TimelineManager — the central clock.
 *
 * Manages global time, frame delta, playback and speed. Updated once per frame
 * by App; objects' animate(time, delta) read from it.
 */
export class TimelineManager {
  time = 0;
  delta = 0;
  frame = 0;

  isPlaying = true;
  speed = 1.0;

  private lastTimestamp = 0;

  /** Advance time from a browser timestamp (ms). Called once per frame. */
  update(timestamp: number): void {
    if (this.lastTimestamp === 0) {
      this.lastTimestamp = timestamp;
      return;
    }

    const rawDelta = (timestamp - this.lastTimestamp) / 1000;
    this.lastTimestamp = timestamp;

    if (this.isPlaying) {
      this.delta = rawDelta * this.speed;
      this.time += this.delta;
      this.frame++;
    } else {
      this.delta = 0;
    }
  }

  play(): void {
    this.isPlaying = true;
  }

  pause(): void {
    this.isPlaying = false;
    this.delta = 0;
  }

  togglePlay(): void {
    this.isPlaying ? this.pause() : this.play();
  }

  reset(): void {
    this.time = 0;
    this.delta = 0;
    this.frame = 0;
  }

  setTime(time: number): void {
    this.time = time;
  }

  setSpeed(speed: number): void {
    this.speed = speed;
  }

  dispose(): void {
    // nothing to dispose currently
  }
}
