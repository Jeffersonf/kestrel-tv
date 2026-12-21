import React, { useState } from 'react';
import { Tv, Heart } from 'lucide-react';
import type { Channel } from '../../types';

interface ChannelCardProps {
  channel: Channel;
  channelNumber: number;
  cardIndex?: number;
  isSelected: boolean;
  isFavorite?: boolean;
  onSelect: (channel: Channel) => void;
  onToggleFavorite?: (channelId: string) => void;
}

export const ChannelCard: React.FC<ChannelCardProps> = ({
  channel,
  channelNumber,
  cardIndex,
  isSelected,
  isFavorite = false,
  onSelect,
  onToggleFavorite,
}) => {
  const [logoError, setLogoError] = useState(false);

  return (
    <div
      role="button"
      tabIndex={0}
      data-tv-card={cardIndex !== undefined ? String(cardIndex) : undefined}
      onClick={() => onSelect(channel)}
      onKeyDown={(e) => {
        if (e.key === 'Enter' || e.key === ' ') {
          e.preventDefault();
          onSelect(channel);
        }
      }}
      className={`group relative rounded-xl px-1.5 py-1.5 xl:px-2.5 xl:py-2.5 border cursor-pointer transition-all duration-150 active:scale-[0.97] focus-visible:scale-[1.04] focus-visible:z-10 flex flex-col items-center justify-between gap-1 xl:gap-2 select-none ${
        isSelected
          ? 'bg-gradient-to-b from-red-600/20 to-red-950/25 border-red-500/80 shadow-lg shadow-red-600/15'
          : 'bg-zinc-900/85 hover:bg-zinc-800/95 border-white/[0.09] hover:border-white/25'
      }`}
    >
      {/* Número do canal */}
      <span
        className={`absolute top-1.5 left-1.5 px-1.5 py-0.5 rounded-md font-mono text-[10px] font-bold leading-none tabular-nums ${
          isSelected ? 'bg-red-600 text-white' : 'bg-zinc-950/90 text-zinc-400'
        }`}
      >
        {String(channelNumber).padStart(2, '0')}
      </span>

      {/* Indicador No Ar + Favorito */}
      <div className="absolute top-1.5 right-1.5 flex items-center gap-1">
        {isSelected && (
          <span className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded-md bg-red-600/25 text-[9px] font-bold uppercase tracking-wider text-red-300">
            <span className="w-1.5 h-1.5 rounded-full bg-red-500 animate-pulse" />
            <span className="hidden sm:inline">No ar</span>
          </span>
        )}
        {onToggleFavorite && (
          <button
            type="button"
            tabIndex={-1}
            onClick={(e) => {
              e.stopPropagation();
              onToggleFavorite(channel.id);
            }}
            aria-label={isFavorite ? 'Remover dos favoritos' : 'Favoritar canal'}
            className={`p-0.5 rounded transition-opacity ${
              isFavorite
                ? 'opacity-100 text-red-500'
                : 'opacity-0 group-hover:opacity-100 text-zinc-400 hover:text-red-400'
            }`}
          >
            <Heart
              className={`w-3.5 h-3.5 ${isFavorite ? 'fill-red-500 text-red-500' : ''}`}
            />
          </button>
        )}
      </div>

      {/* Palco da logo real em destaque (compacto em TV 960x540, amplo em 1440p/4K) */}
      <div className="w-full h-10 xl:h-16 mt-2.5 xl:mt-3.5 px-1.5 xl:px-2.5 py-1 xl:py-1.5 rounded-lg bg-white/[0.06] flex items-center justify-center">
        {channel.logo && !logoError ? (
          <img
            src={channel.logo}
            alt={channel.name}
            loading="lazy"
            onError={() => setLogoError(true)}
            className="max-h-full max-w-[84px] xl:max-w-[132px] w-auto h-auto object-contain drop-shadow-[0_2px_8px_rgba(0,0,0,0.55)] transition-transform duration-150 group-hover:scale-105 group-focus-visible:scale-105"
          />
        ) : (
          <Tv className="w-6 h-6 text-zinc-500" />
        )}
      </div>

      {/* Nome legível a 3 metros na TV */}
      <p
        className={`w-full text-[10px] xl:text-[13px] font-semibold leading-tight text-center truncate px-0.5 ${
          isSelected ? 'text-white' : 'text-zinc-100'
        }`}
      >
        {channel.name}
      </p>
    </div>
  );
};
