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
      className={`group relative rounded-xl p-2.5 sm:p-3 border cursor-pointer transition-all active:scale-[0.98] flex flex-col justify-between gap-2 select-none ${
        isSelected
          ? 'bg-red-600/15 border-red-500/60 shadow-sm shadow-red-600/15'
          : 'bg-zinc-900/75 hover:bg-zinc-800/85 border-white/[0.08] hover:border-white/[0.16]'
      }`}
    >
      <div className="flex items-start justify-between gap-1.5">
        <span
          className={`px-1.5 py-0.5 rounded-md font-mono text-[10px] font-bold tabular-nums ${
            isSelected ? 'bg-red-600 text-white' : 'bg-zinc-950 text-zinc-400'
          }`}
        >
          {String(channelNumber).padStart(2, '0')}
        </span>

        <div className="flex items-center gap-1">
          {isSelected && (
            <span className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded-md bg-red-600/20 text-[9px] font-bold uppercase tracking-wide text-red-400">
              <span className="w-1.5 h-1.5 rounded-full bg-red-500 animate-pulse" />
              No ar
            </span>
          )}
          {onToggleFavorite && (
            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                onToggleFavorite(channel.id);
              }}
              aria-label={isFavorite ? 'Remover dos favoritos' : 'Favoritar canal'}
              className="p-1 rounded-md text-zinc-500 hover:text-red-400 hover:bg-white/5 transition-colors"
            >
              <Heart
                className={`w-3.5 h-3.5 ${isFavorite ? 'fill-red-500 text-red-500' : ''}`}
              />
            </button>
          )}
        </div>
      </div>

      <div className="flex items-center gap-2.5 min-w-0">
        {channel.logo && !logoError ? (
          <img
            src={channel.logo}
            alt=""
            loading="lazy"
            onError={() => setLogoError(true)}
            className="w-9 h-9 sm:w-10 sm:h-10 rounded-lg object-contain bg-zinc-950/90 border border-white/[0.06] p-1 shrink-0"
          />
        ) : (
          <div className="w-9 h-9 sm:w-10 sm:h-10 rounded-lg bg-zinc-950 border border-white/[0.06] flex items-center justify-center text-zinc-500 shrink-0">
            <Tv className="w-4 h-4" />
          </div>
        )}

        <div className="min-w-0 flex-1">
          <p
            className={`text-xs font-bold leading-snug truncate ${
              isSelected ? 'text-white' : 'text-zinc-100'
            }`}
          >
            {channel.name}
          </p>
          <p className="text-[10px] text-zinc-400 truncate mt-0.5">{channel.category}</p>
        </div>
      </div>
    </div>
  );
};
