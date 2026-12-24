export type Direction = 'up' | 'down' | 'left' | 'right';

export interface Box {
  left: number;
  top: number;
  right: number;
  bottom: number;
}

const SLACK = 4;

/** Índice do vizinho mais próximo na direção da seta, ou -1. */
export function pickNext(from: Box, boxes: Box[], dir: Direction, needOverlap = false): number {
  let best = -1;
  let bestScore = Infinity;
  boxes.forEach((to, i) => {
    const vertical = dir === 'up' || dir === 'down';
    const ahead =
      dir === 'down'
        ? to.top - from.bottom
        : dir === 'up'
        ? from.top - to.bottom
        : dir === 'right'
        ? to.left - from.right
        : from.left - to.right;
    if (ahead < -SLACK) return;

    const [a1, a2, b1, b2] = vertical
      ? [from.left, from.right, to.left, to.right]
      : [from.top, from.bottom, to.top, to.bottom];
    const gap = Math.max(0, b1 - a2, a1 - b2);
    if (needOverlap && gap > 0) return;
    const offCenter = Math.abs((a1 + a2) / 2 - (b1 + b2) / 2);
    const score = Math.max(0, ahead) + gap * 3 + offCenter * 0.2;
    if (score < bestScore) {
      bestScore = score;
      best = i;
    }
  });
  return best;
}
