import React, { useEffect, useMemo, useRef, useState } from 'react';
import type { Channel } from '../../types';
import type { useTvFullscreen } from '../../hooks/useTvFullscreen';
import { focusItem } from '../../hooks/useSpatialNav';
import { epgService } from '../../services/epgService';
import { Icon } from '../common/Icon';
import { VideoPlayer } from '../player/VideoPlayer';
import { SourcePicker, type SourceControlState } from './SourcePicker';
import { TvOSDBanner } from './TvOSDBanner';

interface WatchPanelProps {
  channel: Channel | null;
  channelNumber: number;
  /** Partida aberta pela aba Jogos: vira o título, e o canal vai para a linha de baixo. */
  match?: { title: string; league: string };
  channels: Channel[];
  favorites: string[];
  recentChannelIds: string[];
  epgVersion: number;
  inputNumber?: string | null;
  screen: ReturnType<typeof useTvFullscreen>;
  sourcesOpen: boolean;
  onSourcesOpenChange: (open: boolean) => void;
  onPrev: () => void;
  onNext: () => void;
  onSelectChannel: (channel: Channel) => void;
  onToggleFavorite: (channelId: string) => void;
}

function hhmm(sec: number): string {
  return new Date(sec * 1000).toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' });
}

export const WatchPanel: React.FC<WatchPanelProps> = ({
  channel,
  channelNumber,
  match,
  channels,
  favorites,
  recentChannelIds,
  epgVersion,
  inputNumber,
  screen,
  sourcesOpen,
  onSourcesOpenChange,
  onPrev,
  onNext,
  onSelectChannel,
  onToggleFavorite,
}) => {
  const { stageRef, isFullscreen, drawerOpen, setDrawerOpen, toggleFullscreen } = screen;
  const [sourceControl, setSourceControl] = useState<SourceControlState | null>(null);
  const [showOSD, setShowOSD] = useState(false);

  const epg = useMemo(() => {
    void epgVersion;
    return channel ? epgService.getChannelProgram(channel.name) : undefined;
  }, [channel, epgVersion]);

  // Ao trocar de canal em tela cheia mostra a faixa com número e programa.
  const lastIdRef = useRef(channel?.id);
  useEffect(() => {
    if (lastIdRef.current === channel?.id) return;
    lastIdRef.current = channel?.id;
    const on = window.setTimeout(() => setShowOSD(true), 0);
    const off = window.setTimeout(() => setShowOSD(false), 3200);
    return () => {
      window.clearTimeout(on);
      window.clearTimeout(off);
    };
  }, [channel?.id]);

  // Em tela cheia nada atrás do vídeo fica em foco; na volta, o controle cai no canal que está tocando.
  const beforeRef = useRef<HTMLElement | null>(null);
  const wasFullscreenRef = useRef(false);
  useEffect(() => {
    if (isFullscreen) {
      beforeRef.current = document.activeElement as HTMLElement | null;
      beforeRef.current?.blur();
    } else if (wasFullscreenRef.current) {
      const before = beforeRef.current;
      const row = document.querySelector<HTMLElement>('[data-active-channel]');
      focusItem(before?.isConnected && !before.closest('[data-channel-list]') ? before : row);
    }
    wasFullscreenRef.current = isFullscreen;
  }, [isFullscreen]);

  const isFav = channel ? favorites.includes(channel.id) : false;
  const now = epg?.current;

  return (
    <section className="order-1 flex min-w-0 shrink-0 flex-col tv:order-2 tv:min-h-0 tv:flex-1 tv:gap-3">
      <div
        ref={stageRef}
        className={
          isFullscreen
            ? 'fixed inset-0 z-50 h-screen w-screen bg-black'
            : 'w-full overflow-hidden bg-black tv:max-w-[calc((100dvh-var(--stage-gap))*1.7778)] tv:rounded-[20px]'
        }
      >
        {channel ? (
          <VideoPlayer
            key={channel.id}
            title={match ? `${match.title}, ${channel.name}` : channel.name}
            sources={channel.sources}
            isLive={true}
            onPrevChannel={onPrev}
            onNextChannel={onNext}
            isFullscreen={isFullscreen}
            onToggleFullscreen={toggleFullscreen}
            drawerOpen={drawerOpen}
            onDrawerOpenChange={setDrawerOpen}
            channels={channels}
            activeChannelId={channel.id}
            favorites={favorites}
            recentChannelIds={recentChannelIds}
            epgVersion={epgVersion}
            onSelectChannel={onSelectChannel}
            onToggleFavorite={onToggleFavorite}
            onSourceStateChange={setSourceControl}
          />
        ) : (
          <div className="flex aspect-video w-full items-center justify-center text-[15px] text-[#a4a9a2]">
            Nenhum canal carregado
          </div>
        )}

        <TvOSDBanner
          channel={channel}
          channelNumber={channelNumber}
          epg={epg}
          visible={(showOSD && isFullscreen && !drawerOpen) || Boolean(inputNumber)}
          inputNumber={inputNumber}
        />
      </div>

      {channel && (
        <div className="flex items-start gap-3 px-4 pt-3.5 tv:max-w-[calc((100dvh-var(--stage-gap))*1.7778)] tv:px-1 tv:pt-0">
          <div className="min-w-0 flex-1">
            <h1 className="line-clamp-2 text-[22px] tv:line-clamp-1 font-medium leading-tight tracking-[-0.01em] xl:text-[28px]">
              {match ? match.title : channel.name}
            </h1>
            <p className="mt-0.5 truncate text-[14px] text-label-2 xl:text-[16px]">
              {match ? `${channel.name}, ${match.league}` : now ? now.title : channel.category}
            </p>
            {now && !match && epg && (
              <div className="tnum mt-2 flex items-center gap-2.5 text-[13px] text-label-2">
                <span>{hhmm(now.start)}</span>
                <span className="h-1 min-w-[40px] max-w-[220px] flex-1 overflow-hidden rounded-full bg-pill">
                  <span
                    className="block h-full rounded-full bg-primary"
                    style={{ width: `${epg.progressPercent}%` }}
                  />
                </span>
                <span>{hhmm(now.end)}</span>
                {epg.next && (
                  <span className="hidden min-w-0 truncate xl:inline">
                    Depois: {epg.next.title}
                  </span>
                )}
              </div>
            )}
          </div>

          <div data-nav-group className="flex shrink-0 items-center gap-2">
            <button
              type="button"
              onClick={() => onToggleFavorite(channel.id)}
              aria-pressed={isFav}
              aria-label={isFav ? 'Remover dos favoritos' : 'Favoritar'}
              className={`btn-round ${isFav ? '!border-transparent !bg-soft !text-accent' : ''}`}
            >
              <Icon name={isFav ? 'star' : 'star_border'} className="h-[22px] w-[22px]" />
            </button>
            {sourceControl && sourceControl.total > 1 && (
              <SourcePicker
                control={sourceControl}
                open={sourcesOpen && !isFullscreen}
                onOpenChange={onSourcesOpenChange}
              />
            )}
            <button
              type="button"
              onClick={toggleFullscreen}
              className="btn btn-main hidden tv:inline-flex low:px-3"
            >
              <Icon name="fullscreen" className="h-6 w-6" />
              <span className="low:sr-only">Tela cheia</span>
            </button>
          </div>
        </div>
      )}
    </section>
  );
};
