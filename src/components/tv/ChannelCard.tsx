import React, { useState } from 'react';
import { Tv, Heart } from 'lucide-react';
import type { Channel } from '../../types';

interface ChannelCardProps {
  channel: Channel;
  channelNumber: number;
  isSelected: boolean;
  isFavorite?: boolean;
  onSelect: (channel: Channel) => void;
  onToggleFavorite?: (channelId: string) => void;
}

export const ChannelCard: React.FC<ChannelCardProps> = ({
  channel,
  channelNumber,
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
      onClick={() => onSelect(channel)}
      onKeyDown={(e) => {
        if (e.key === 'Enter' || e.key === ' ') {
          e.preventDefault();
          onSelect(channel);
        }
      }}
      className={`group relative rounded-xl px-2 py-2 border cursor-pointer transition-all active:scale-[0.97] focus:outline-none focus-visible:ring-2 focus-visible:ring-red-500 focus-visible:ring-offset-2 focus-visible:ring-offset-[#09090b] focus-visible:scale-[1.03] focus-visible:z-10 flex flex-col items-center justify-between gap-1.5 select-none ${
        isSelected
          ? 'bg-red-600/18 border-red-500/80 shadow-md shadow-red-600/20'
          : 'bg-zinc-900/80 hover:bg-zinc-800/90 border-white/[0.08] hover:border-white/25'
      }`}
    >
      {/* Número do canal */}
      <span
        className={`absolute top-1.5 left-1.5 px-1.5 py-0.5 rounded font-mono text-[10px] font-bold leading-none tabular-nums ${
          isSelected ? 'bg-red-600 text-white' : 'bg-zinc-950/90 text-zinc-400'
        }`}
      >
        {String(channelNumber).padStart(2, '0')}
      </span>

      {/* Indicador No Ar + Favorito */}
      <div className="absolute top-1.5 right-1.5 flex items-center gap-1">
        {isSelected && (
          <span
            title="No ar"
            className="w-2 h-2 rounded-full bg-red-500 animate-pulse"
          />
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

      {/* Palco da logo real em destaque (legível na TV a distância) */}
      <div className="w-full h-13 sm:h-14 mt-3 px-2 py-1 rounded-lg bg-white/[0.05] flex items-center justify-center">
        {channel.logo && !logoError ? (
          <img
            src={channel.logo}
            alt={channel.name}
            loading="lazy"
            onError={() => setLogoError(true)}
            className="max-h-full max-w-[104px] sm:max-w-[116px] w-auto h-auto object-contain drop-shadow-[0_2px_6px_rgba(0,0,0,0.55)] transition-transform group-hover:scale-105 group-focus-visible:scale-105"
          />
        ) : (
          <Tv className="w-6 h-6 text-zinc-500" />
        )}
      </div>

      {/* Nome legível a distância na TV */}
      <p
        className={`w-full text-[11px] sm:text-xs font-semibold leading-tight text-center truncate px-0.5 ${
          isSelected ? 'text-white' : 'text-zinc-200'
        }`}
      >
        {channel.name}
      </p>
    </div>
  );
};
