import { describe, it, expect, beforeEach } from 'vitest';
import {
  DEFAULT_PIN_HASH,
  hashPin,
  sha256HexFallback,
  privateAuthService,
  isValidPinFormat,
} from '../privateAuthService';

function createMemoryStorage(): Storage {
  const map = new Map<string, string>();
  return {
    get length() {
      return map.size;
    },
    clear() {
      map.clear();
    },
    getItem(key: string) {
      return map.has(key) ? map.get(key)! : null;
    },
    key(index: number) {
      return Array.from(map.keys())[index] ?? null;
    },
    removeItem(key: string) {
      map.delete(key);
    },
    setItem(key: string, value: string) {
      map.set(key, String(value));
    },
  };
}

describe('privateAuthService', () => {
  beforeEach(() => {
    Object.defineProperty(globalThis, 'localStorage', {
      value: createMemoryStorage(),
      configurable: true,
    });
    Object.defineProperty(globalThis, 'sessionStorage', {
      value: createMemoryStorage(),
      configurable: true,
    });
    privateAuthService.lockSession();
    privateAuthService.resetRateLimit();
  });

  it('computes identical SHA-256 in Web Crypto and pure-JS fallback for default PIN 3202', async () => {
    const webCryptoHash = await hashPin('3202');
    const fallbackHash = sha256HexFallback('kestrel-tv:private:3202');
    expect(webCryptoHash).toBe(DEFAULT_PIN_HASH);
    expect(fallbackHash).toBe(DEFAULT_PIN_HASH);
  });

  it('unlocks with default PIN 3202 and locks cleanly', async () => {
    expect(privateAuthService.isUnlocked()).toBe(false);
    const res = await privateAuthService.verifyPin('3202');
    expect(res.ok).toBe(true);
    expect(privateAuthService.isUnlocked()).toBe(true);

    privateAuthService.lockSession();
    expect(privateAuthService.isUnlocked()).toBe(false);
  });

  it('triggers temporary lockout after 5 consecutive wrong attempts', async () => {
    const now = 1_000_000;
    for (let i = 0; i < 4; i++) {
      const r = await privateAuthService.verifyPin('9999', now);
      expect(r.ok).toBe(false);
      expect(r.lockoutMs).toBeUndefined();
    }
    const fifth = await privateAuthService.verifyPin('9999', now);
    expect(fifth.ok).toBe(false);
    expect(fifth.lockoutMs).toBe(5000);

    const blocked = await privateAuthService.verifyPin('3202', now + 1000);
    expect(blocked.ok).toBe(false);
    expect(blocked.lockoutMs).toBe(4000);

    const afterCooldown = await privateAuthService.verifyPin('3202', now + 6000);
    expect(afterCooldown.ok).toBe(true);
  });

  it('validates PIN format and supports changing & resetting PIN', async () => {
    expect(isValidPinFormat('123')).toBe(false);
    expect(isValidPinFormat('abcd')).toBe(false);
    expect(isValidPinFormat('1234')).toBe(true);
    expect(isValidPinFormat('12345678')).toBe(true);

    const badCurrent = await privateAuthService.changePin('0000', '9876');
    expect(badCurrent.ok).toBe(false);

    const changed = await privateAuthService.changePin('3202', '9876');
    expect(changed.ok).toBe(true);
    expect(privateAuthService.hasCustomPin()).toBe(true);

    privateAuthService.lockSession();
    expect((await privateAuthService.verifyPin('3202')).ok).toBe(false);
    expect((await privateAuthService.verifyPin('9876')).ok).toBe(true);

    const reset = await privateAuthService.resetPinToDefault('9876');
    expect(reset.ok).toBe(true);
    expect(privateAuthService.hasCustomPin()).toBe(false);
    expect((await privateAuthService.verifyPin('3202')).ok).toBe(true);
  });
});
