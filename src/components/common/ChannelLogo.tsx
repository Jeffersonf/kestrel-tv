import React, { useState } from 'react';
import { Icon } from './Icon';

/** Os logos vêm desenhados para fundo escuro, então a placa é escura nos dois temas. */
export const ChannelLogo: React.FC<{ src?: string; className?: string }> = ({
  src,
  className = 'h-9 w-14',
}) => {
  const [failed, setFailed] = useState<string | null>(null);
  return (
    <span
      className={`flex shrink-0 items-center justify-center overflow-hidden rounded-[10px] bg-[#1f1f24] p-1.5 text-[#a4a9a2] ${className}`}
    >
      {src && failed !== src ? (
        <img
          src={src}
          alt=""
          loading="lazy"
          onError={() => setFailed(src)}
          className="max-h-full max-w-full object-contain"
        />
      ) : (
        <Icon name="live_tv" className="h-5 w-5" />
      )}
    </span>
  );
};
