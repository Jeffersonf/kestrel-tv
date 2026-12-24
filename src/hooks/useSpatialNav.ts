import { useEffect } from 'react';
import { pickNext, type Direction } from '../services/spatialNav';

const KEYS: Record<string, Direction> = {
  ArrowUp: 'up',
  ArrowDown: 'down',
  ArrowLeft: 'left',
  ArrowRight: 'right',
};

const FOCUSABLE = 'button, input:not([type="checkbox"]), select, [data-nav-item]';

function focusables(root: ParentNode): HTMLElement[] {
  return Array.from(root.querySelectorAll<HTMLElement>(FOCUSABLE)).filter(
    (el) => !el.hasAttribute('disabled') && el.tabIndex >= 0 && el.getClientRects().length > 0
  );
}

function onScreen(el: HTMLElement): boolean {
  const r = el.getBoundingClientRect();
  if (r.bottom <= 0 || r.top >= window.innerHeight || r.right <= 0 || r.left >= window.innerWidth) {
    return false;
  }
  const box = el.closest('[data-nav-scroll]')?.getBoundingClientRect();
  return !box || (r.bottom > box.top + 4 && r.top < box.bottom - 4);
}

export function focusItem(el: HTMLElement | null | undefined): void {
  if (!el) return;
  el.focus({ preventScroll: true });
  el.scrollIntoView({ block: 'nearest', inline: 'nearest' });
}

/** Espera a tela redesenhar antes de procurar o item: o VOLTAR da TV chega fora dos eventos do React. */
export function afterRender(run: () => void): void {
  window.setTimeout(run, 60);
}

/** Item por onde o controle começa: o que está ativo ou o primeiro do bloco principal. */
export function focusStart(): void {
  const start = document.querySelector('[data-nav-start]');
  if (!start) return;
  focusItem(
    start.querySelector<HTMLElement>('[data-active="true"]') || focusables(start)[0] || null
  );
}

/** Setas do controle remoto e do teclado. Cada `data-nav-group` é uma coluna ou faixa. */
export function useSpatialNav(): void {
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      const dir = KEYS[e.key];
      if (!dir || e.defaultPrevented || e.altKey || e.ctrlKey || e.metaKey) return;
      if (document.querySelector('[data-player-fullscreen="true"]')) return;

      const modal = document.querySelector<HTMLElement>('[data-nav-modal]');
      const scope = modal || document;
      const current = document.activeElement as HTMLElement | null;

      if (!current || current === document.body || !scope.contains(current)) {
        e.preventDefault();
        if (modal) focusItem(focusables(modal)[0]);
        else focusStart();
        return;
      }

      const typing = current.tagName === 'INPUT';
      if (typing && (dir === 'left' || dir === 'right')) return;
      e.preventDefault();

      const all = focusables(scope).filter((el) => el !== current);
      const group = current.closest('[data-nav-group]');
      const from = current.getBoundingClientRect();
      const rects = (list: HTMLElement[]) => list.map((el) => el.getBoundingClientRect());

      const inside = group ? all.filter((el) => el.closest('[data-nav-group]') === group) : [];
      const near = inside[pickNext(from, rects(inside), dir)];
      if (near) {
        focusItem(near);
        return;
      }

      const outside = all.filter((el) => !inside.includes(el) && onScreen(el));
      const vertical = dir === 'up' || dir === 'down';
      const boxes = rects(outside);
      // Para cima sempre chega às abas, mesmo quando nada está alinhado com o item atual.
      const target =
        outside[pickNext(from, boxes, dir, vertical)] ||
        (dir === 'up'
          ? scope.querySelector<HTMLElement>('header [data-nav-group] [data-active="true"]')
          : null);
      if (!target) return;
      const active = target
        .closest('[data-nav-group]')
        ?.querySelector<HTMLElement>('[data-active="true"]');
      focusItem(active && onScreen(active) ? active : target);
    };

    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, []);
}
