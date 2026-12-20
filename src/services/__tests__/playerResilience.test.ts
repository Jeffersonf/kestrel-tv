import { describe, it, expect } from 'vitest';
import {
  PLAYER_RESILIENCE,
  computeNextFailoverAction,
  getBufferedAheadSeconds,
  buildResilientHlsConfig,
} from '../playerResilience';

describe('playerResilience', () => {
  it('retries current source with backoff before switching to the next source', () => {
    const s0 = { sourceIndex: 0, sourceCount: 3, retryInSource: 0, cycle: 1 };

    const a1 = computeNextFailoverAction(s0);
    expect(a1.type).toBe('retry-source');
    if (a1.type === 'retry-source') {
      expect(a1.delayMs).toBe(1000);
      expect(a1.nextState.retryInSource).toBe(1);
    }

    const a2 = computeNextFailoverAction(a1.nextState);
    expect(a2.type).toBe('retry-source');
    if (a2.type === 'retry-source') {
      expect(a2.delayMs).toBe(2000);
      expect(a2.nextState.retryInSource).toBe(2);
    }

    const a3 = computeNextFailoverAction(a2.nextState);
    expect(a3.type).toBe('switch-source');
    expect(a3.nextState.sourceIndex).toBe(1);
    expect(a3.nextState.retryInSource).toBe(0);
  });

  it('switches immediately on hard failure and cycles once across all sources before exhausting', () => {
    const start = { sourceIndex: 0, sourceCount: 2, retryInSource: 0, cycle: 1 };

    const toSecond = computeNextFailoverAction(start, { immediateSwitch: true });
    expect(toSecond.type).toBe('switch-source');
    expect(toSecond.nextState.sourceIndex).toBe(1);
    expect(toSecond.nextState.cycle).toBe(1);

    const toCycle2 = computeNextFailoverAction(toSecond.nextState, { immediateSwitch: true });
    expect(toCycle2.type).toBe('switch-source');
    expect(toCycle2.nextState.sourceIndex).toBe(0);
    expect(toCycle2.nextState.cycle).toBe(2);

    const cycle2Second = computeNextFailoverAction(toCycle2.nextState, { immediateSwitch: true });
    expect(cycle2Second.type).toBe('switch-source');
    expect(cycle2Second.nextState.sourceIndex).toBe(1);

    const exhausted = computeNextFailoverAction(cycle2Second.nextState, { immediateSwitch: true });
    expect(exhausted.type).toBe('exhausted');
  });

  it('computes buffered seconds ahead of currentTime accurately', () => {
    const ranges = {
      length: 2,
      start: (i: number) => (i === 0 ? 0 : 10),
      end: (i: number) => (i === 0 ? 5 : 28.5),
    };
    expect(getBufferedAheadSeconds(ranges, 12)).toBeCloseTo(16.5, 1);
    expect(getBufferedAheadSeconds(ranges, 50)).toBe(0);
  });

  it('builds a resilient live HLS config with generous anti-freeze buffer and retries', () => {
    const cfg = buildResilientHlsConfig(true);
    expect(cfg.maxBufferLength).toBeGreaterThanOrEqual(45);
    expect(cfg.liveSyncDurationCount).toBeGreaterThanOrEqual(5);
    expect(cfg.lowLatencyMode).toBe(false);
    expect(cfg.fragLoadPolicy?.default.errorRetry?.maxNumRetry).toBeGreaterThanOrEqual(3);
    expect(PLAYER_RESILIENCE.MAX_RETRIES_PER_SOURCE).toBeGreaterThanOrEqual(2);
  });
});
