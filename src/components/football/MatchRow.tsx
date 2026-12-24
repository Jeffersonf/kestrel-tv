import React from 'react';
import type { Channel } from '../../types';
import type { FootballMatch, FootballTeam } from '../../services/footballService';
import { Icon } from '../common/Icon';

interface MatchRowProps {
  match: FootballMatch;
  channel?: Channel | null;
  channelOptions: Channel[];
  isMarked: boolean;
  onOpen: () => void;
  onToggleMark: () => void;
  onRemove: () => void;
  onChangeChannel: (channelId: string) => void;
}

function timeOf(rawDate: string): string {
  const d = new Date(rawDate);
  return Number.isNaN(d.getTime())
    ? '--:--'
    : d.toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' });
}

const Crest: React.FC<{ team: FootballTeam }> = ({ team }) =>
  team.logo ? (
    <img src={team.logo} alt="" loading="lazy" className="h-9 w-9 shrink-0 object-contain xl:h-11 xl:w-11" />
  ) : (
    <Icon name="sports_soccer" className="sub h-8 w-8" />
  );

export const MatchRow: React.FC<MatchRowProps> = ({
  match,
  channel,
  channelOptions,
  isMarked,
  onOpen,
  onToggleMark,
  onRemove,
  onChangeChannel,
}) => {
  const isLive = match.status === 'LIVE';
  const minute = match.statusText.replace(/ao vivo/i, '').trim();
  const options =
    channel && !channelOptions.some((c) => c.id === channel.id)
      ? [channel, ...channelOptions]
      : channelOptions;

  return (
    <div className="card flex flex-col p-1.5 tv:flex-row tv:items-center tv:gap-2 tv:pr-3">
      <button
        type="button"
        data-match
        onClick={onOpen}
        className="row min-w-0 flex-1 flex-col !gap-2 px-3 py-3 tv:min-h-[76px] tv:flex-row tv:!gap-4 tv:py-2 xl:min-h-[92px]"
      >
        <span className="sub w-full shrink-0 truncate text-[14px] tv:w-[120px] xl:w-[170px] low:hidden xl:text-[16px]">
          {match.league}
        </span>
        <span className="grid w-full min-w-0 flex-1 grid-cols-[1fr_auto_1fr] items-center gap-3">
          <span className="flex min-w-0 items-center justify-end gap-2.5">
            <span className="line-clamp-2 min-w-0 text-right text-[15px] font-medium leading-tight xl:text-[18px]">
              {match.homeTeam.name}
            </span>
            <Crest team={match.homeTeam} />
          </span>
          <span className="tnum min-w-[72px] text-center">
            <span className="block text-[22px] font-medium leading-tight xl:text-[28px]">
              {isLive
                ? `${match.homeTeam.score ?? 0} x ${match.awayTeam.score ?? 0}`
                : timeOf(match.rawDate)}
            </span>
            {isLive && (
              <span className="live flex items-center justify-center gap-1.5 text-[13px] font-medium">
                <span className="h-1.5 w-1.5 rounded-full bg-current" />
                {minute || 'Ao vivo'}
              </span>
            )}
          </span>
          <span className="flex min-w-0 items-center gap-2.5">
            <Crest team={match.awayTeam} />
            <span className="line-clamp-2 min-w-0 text-[15px] font-medium leading-tight xl:text-[18px]">
              {match.awayTeam.name}
            </span>
          </span>
        </span>
      </button>

      <div className="flex items-center gap-2 px-2 pb-1.5 tv:p-0">
        <label className="relative flex h-11 min-w-0 flex-1 items-center gap-2 rounded-full border border-hair bg-pill pl-4 pr-3 text-[14px] font-medium focus-within:outline focus-within:outline-[3px] focus-within:outline-offset-2 focus-within:outline-[var(--focus)] tv:w-[150px] tv:flex-none xl:w-[200px] low:w-[120px]">
          <span className="min-w-0 flex-1 truncate">{channel?.name || match.broadcastLabel}</span>
          <Icon name="swap_horiz" className="h-5 w-5 text-label-2" />
          <select
            aria-label={`Canal de ${match.homeTeam.name} x ${match.awayTeam.name}`}
            value={channel?.id || ''}
            onChange={(e) => onChangeChannel(e.target.value)}
            className="absolute inset-0 h-full w-full cursor-pointer opacity-0"
          >
            {!channel && <option value="">Escolher canal</option>}
            {options.map((ch) => (
              <option key={ch.id} value={ch.id}>
                {ch.name}
              </option>
            ))}
          </select>
        </label>
        {match.isCustom ? (
          <button type="button" onClick={onRemove} aria-label="Remover jogo" className="btn-round !text-alert">
            <Icon name="delete" className="h-[22px] w-[22px]" />
          </button>
        ) : (
          <button
            type="button"
            onClick={onToggleMark}
            aria-pressed={isMarked}
            aria-label={isMarked ? 'Desmarcar jogo' : 'Marcar jogo'}
            className={`btn-round ${isMarked ? '!border-transparent !bg-soft !text-accent' : ''}`}
          >
            <Icon name={isMarked ? 'notifications' : 'notifications_none'} className="h-[22px] w-[22px]" />
          </button>
        )}
      </div>
    </div>
  );
};
