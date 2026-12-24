import React from 'react';
import { Icon, type IconName } from '../common/Icon';

/** Botão redondo ao lado da barra de baixo, no celular. */
export const RoundAction: React.FC<{ icon: IconName; label: string; onClick: () => void }> = ({
  icon,
  label,
  onClick,
}) => (
  <button
    type="button"
    aria-label={label}
    onClick={onClick}
    className="fixed bottom-[calc(16px+env(safe-area-inset-bottom))] right-4 z-40 flex h-[62px] w-[62px] items-center justify-center rounded-full bg-gradient-to-b from-[#9c6bff] to-[#6d28d9] text-white tv:hidden"
  >
    <Icon name={icon} className="h-7 w-7" />
  </button>
);
