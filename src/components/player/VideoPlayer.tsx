import React, { useEffect, useRef, useState, useCallback, useMemo } from 'react';
import Hls from 'hls.js';
import { Icon } from '../common/Icon';
import { SourcePicker } from '../tv/SourcePicker';
import type { Channel, ChannelSource } from '../../types';
import {
  proxyService,
  createProxyHlsLoader,
  createProxyFragLoader,
} from '../../services/proxyService';
import {
  PLAYER_RESILIENCE,
  buildResilientHlsConfig,
  computeNextFailoverAction,
  getBufferedAheadSeconds,
  type FailoverState,
} from '../../services/playerResilience';
import { FullscreenChannelDrawer } from './FullscreenChannelDrawer';

interface VideoPlayerProps {
  title: string;
  sources: (ChannelSource | string)[];
  isLive?: boolean;
  onPrevChannel?: () => void;
  onNextChannel?: () => void;
  isFullscreen?: boolean;
  onToggleFullscreen?: () => void;
  drawerOpen?: boolean;
  onDrawerOpenChange?: (open: boolean) => void;
  channels?: Channel[];
  activeChannelId?: string;
  favorites?: string[];
  recentChannelIds?: string[];
  epgVersion?: number;
  onSelectChannel?: (channel: Channel) => void;
  onToggleFavorite?: (channelId: string) => void;
  onSourceStateChange?: (info: {
    currentIndex: number;
    total: number;
    sources: { name: string }[];
    selectSource: (idx: number) => void;
  }) => void;
}

function isAndroidTvWebView(): boolean {
  return typeof navigator !== 'undefined' && /KestrelTVApp/i.test(navigator.userAgent);
}

export const VideoPlayer: React.FC<VideoPlayerProps> = ({
  title,
  sources,
  isLive = true,
  onPrevChannel,
  onNextChannel,
  isFullscreen: controlledFullscreen,
  onToggleFullscreen: controlledToggleFullscreen,
  drawerOpen: controlledDrawerOpen,
  onDrawerOpenChange,
  channels = [],
  activeChannelId,
  favorites = [],
  recentChannelIds = [],
  epgVersion = 0,
  onSelectChannel,
  onToggleFavorite,
  onSourceStateChange,
}) => {
  const videoRef = useRef<HTMLVideoElement>(null);
  const containerRef = useRef<HTMLDivElement>(null);
  const hlsRef = useRef<Hls | null>(null);
  const controlsTimeoutRef = useRef<number | null>(null);
  const retryTimerRef = useRef<number | null>(null);

  const lastTimeRef = useRef<number>(0);
  const lastProgressAtRef = useRef<number>(0);
  const playingStableSinceRef = useRef<number | null>(null);
  const hasStartedPlayingRef = useRef<boolean>(false);
  const softRecoveredAtRef = useRef<number>(0);
  const userPausedRef = useRef<boolean>(false);
  const userMutedRef = useRef<boolean>(false);
  const autoMutedRef = useRef<boolean>(false);
  const isWaitingRetryRef = useRef<boolean>(false);
  const mediaErrorRecoveriesRef = useRef<number>(0);
  const isLoadingRef = useRef<boolean>(true);
  const statusNoticeRef = useRef<string | null>(null);

  const playableSources = useMemo(() => proxyService.expandSources(sources), [sources]);

  const failoverRef = useRef<FailoverState>({
    sourceIndex: 0,
    sourceCount: playableSources.length,
    retryInSource: 0,
    cycle: 1,
  });

  const [currentSourceIndex, setCurrentSourceIndex] = useState(0);
  const [retryTick, setRetryTick] = useState(0);
  const [isPlaying, setIsPlaying] = useState(false);
  const [isMuted, setIsMuted] = useState(false);
  const [showUnmuteNotice, setShowUnmuteNotice] = useState(false);
  const [internalFullscreen, setInternalFullscreen] = useState(false);
  const [internalDrawerOpen, setInternalDrawerOpen] = useState(false);
  const [isLoading, setIsLoading] = useState(() => playableSources.length > 0);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [statusNotice, setStatusNotice] = useState<string | null>(null);
  const [reconnectCountdown, setReconnectCountdown] = useState<number | null>(null);
  const [showControls, setShowControls] = useState(false);
  const [showSourceMenu, setShowSourceMenu] = useState(false);

  const setLoadingSafe = useCallback((val: boolean) => {
    if (isLoadingRef.current !== val) {
      isLoadingRef.current = val;
      setIsLoading(val);
    }
  }, []);

  const setStatusSafe = useCallback((val: string | null) => {
    if (statusNoticeRef.current !== val) {
      statusNoticeRef.current = val;
      setStatusNotice(val);
    }
  }, []);

  const isFullscreen =
    controlledFullscreen !== undefined ? controlledFullscreen : internalFullscreen;
  const drawerOpen =
    controlledDrawerOpen !== undefined ? controlledDrawerOpen : internalDrawerOpen;

  const setDrawerOpen = useCallback(
    (next: boolean) => {
      if (onDrawerOpenChange) {
        onDrawerOpenChange(next);
      } else {
        setInternalDrawerOpen(next);
      }
    },
    [onDrawerOpenChange]
  );

  const activeSource = playableSources[currentSourceIndex] || playableSources[0];
  const displayError = !activeSource?.url
    ? 'Nenhuma fonte reproduzível disponível para este canal.'
    : errorMsg;

  const clearRetryTimer = useCallback(() => {
    if (retryTimerRef.current) {
      window.clearTimeout(retryTimerRef.current);
      retryTimerRef.current = null;
    }
    isWaitingRetryRef.current = false;
  }, []);

  const revealControls = useCallback(() => {
    setShowControls(true);
    if (controlsTimeoutRef.current) window.clearTimeout(controlsTimeoutRef.current);
    controlsTimeoutRef.current = window.setTimeout(() => {
      if (!showSourceMenu && !displayError && !drawerOpen) {
        setShowControls(false);
      }
    }, 2600);
  }, [showSourceMenu, displayError, drawerOpen]);

  const handleSelectSource = useCallback(
    (idx: number) => {
      clearRetryTimer();
      failoverRef.current = {
        sourceIndex: idx,
        sourceCount: playableSources.length,
        retryInSource: 0,
        cycle: 1,
      };
      setReconnectCountdown(null);
      setCurrentSourceIndex(idx);
      setShowSourceMenu(false);
      setLoadingSafe(true);
      setErrorMsg(null);
      setStatusSafe(`Fonte ${idx + 1}/${playableSources.length}...`);
    },
    [clearRetryTimer, playableSources.length, setLoadingSafe, setStatusSafe]
  );

  useEffect(() => {
    if (!onSourceStateChange) return;
    onSourceStateChange({
      currentIndex: currentSourceIndex,
      total: playableSources.length,
      sources: playableSources.map((s) => ({ name: s.name })),
      selectSource: handleSelectSource,
    });
  }, [currentSourceIndex, playableSources, handleSelectSource, onSourceStateChange]);

  const triggerFailover = useCallback(
    (immediateSwitch = false) => {
      if (isWaitingRetryRef.current) return;

      const currentState: FailoverState = {
        ...failoverRef.current,
        sourceIndex: currentSourceIndex,
        sourceCount: playableSources.length,
      };
      const action = computeNextFailoverAction(currentState, { immediateSwitch });
      failoverRef.current = action.nextState;

      if (hlsRef.current) {
        hlsRef.current.destroy();
        hlsRef.current = null;
      }

      if (action.type === 'retry-source') {
        isWaitingRetryRef.current = true;
        setLoadingSafe(true);
        setErrorMsg(null);
        setReconnectCountdown(null);
        setStatusSafe(action.notice);
        clearRetryTimer();
        isWaitingRetryRef.current = true;
        retryTimerRef.current = window.setTimeout(() => {
          isWaitingRetryRef.current = false;
          setRetryTick((t) => t + 1);
        }, action.delayMs);
        return;
      }

      if (action.type === 'switch-source') {
        clearRetryTimer();
        setLoadingSafe(true);
        setErrorMsg(null);
        setReconnectCountdown(null);
        setStatusSafe(action.notice);
        if (action.nextState.sourceIndex === currentSourceIndex) {
          setRetryTick((t) => t + 1);
        } else {
          setCurrentSourceIndex(action.nextState.sourceIndex);
        }
        return;
      }

      clearRetryTimer();
      setLoadingSafe(false);
      setStatusSafe(null);
      setErrorMsg(action.message);
      setReconnectCountdown(PLAYER_RESILIENCE.AUTO_RECONNECT_DELAY_SEC);
    },
    [clearRetryTimer, currentSourceIndex, playableSources.length, setLoadingSafe, setStatusSafe]
  );

  useEffect(() => {
    if (reconnectCountdown === null) return;
    if (reconnectCountdown <= 0) {
      const id = window.setTimeout(() => {
        failoverRef.current = {
          sourceIndex: 0,
          sourceCount: playableSources.length,
          retryInSource: 0,
          cycle: 1,
        };
        setReconnectCountdown(null);
        setErrorMsg(null);
        setLoadingSafe(true);
        setStatusSafe('Reconectando...');
        setCurrentSourceIndex(0);
        setRetryTick((t) => t + 1);
      }, 0);
      return () => window.clearTimeout(id);
    }

    const timer = window.setTimeout(() => {
      setReconnectCountdown((prev) => (prev !== null ? prev - 1 : null));
    }, 1_000);
    return () => window.clearTimeout(timer);
  }, [reconnectCountdown, playableSources.length, setLoadingSafe, setStatusSafe]);

  useEffect(() => {
    const onOnline = () => {
      if (errorMsg || isLoadingRef.current) {
        clearRetryTimer();
        failoverRef.current = {
          sourceIndex: 0,
          sourceCount: playableSources.length,
          retryInSource: 0,
          cycle: 1,
        };
        setErrorMsg(null);
        setReconnectCountdown(null);
        setLoadingSafe(true);
        setStatusSafe('Reconectando...');
        setCurrentSourceIndex(0);
        setRetryTick((t) => t + 1);
      }
    };
    window.addEventListener('online', onOnline);
    return () => window.removeEventListener('online', onOnline);
  }, [clearRetryTimer, errorMsg, playableSources.length, setLoadingSafe, setStatusSafe]);

  useEffect(() => {
    if (!showUnmuteNotice) return;
    const unmuteOnInteraction = () => {
      const v = videoRef.current;
      if (!v || !autoMutedRef.current) return;
      v.muted = false;
      v.volume = 1;
      autoMutedRef.current = false;
      setIsMuted(false);
      setShowUnmuteNotice(false);
    };
    window.addEventListener('keydown', unmuteOnInteraction, { once: true });
    return () => window.removeEventListener('keydown', unmuteOnInteraction);
  }, [showUnmuteNotice]);

  useEffect(() => {
    const video = videoRef.current;
    if (!video || !activeSource?.url) return;

    const tvApp = isAndroidTvWebView();
    let tvUnmuteRetryTimer: number | null = null;

    clearRetryTimer();
    lastTimeRef.current = 0;
    lastProgressAtRef.current = Date.now();
    playingStableSinceRef.current = null;
    hasStartedPlayingRef.current = false;
    softRecoveredAtRef.current = 0;
    userPausedRef.current = false;
    autoMutedRef.current = false;
    mediaErrorRecoveriesRef.current = 0;

    failoverRef.current = {
      ...failoverRef.current,
      sourceIndex: currentSourceIndex,
      sourceCount: playableSources.length,
    };

    if (hlsRef.current) {
      hlsRef.current.destroy();
      hlsRef.current = null;
    }
    video.pause();
    video.removeAttribute('src');
    video.load();

    if (!userMutedRef.current) {
      video.muted = false;
      video.volume = 1;
    }

    const streamUrl = activeSource.url;
    const isDirectVideo = /\.(mp4|mkv|webm|mov)(\?|$)/i.test(streamUrl);
    const isHls =
      !isDirectVideo && (streamUrl.includes('.m3u8') || streamUrl.includes('.txt') || isLive);

    const tryAutoPlay = (attempt = 0) => {
      if (userPausedRef.current) return;
      if (!userMutedRef.current) {
        video.muted = false;
      }

      video
        .play()
        .then(() => {
          setIsPlaying(true);
          autoMutedRef.current = false;
          setIsMuted(video.muted);
          setShowUnmuteNotice(video.muted && !userMutedRef.current);
        })
        .catch((err: unknown) => {
          const errName = (err as { name?: string } | null)?.name;
          if (errName === 'AbortError') return;

          if (tvApp && attempt < 2) {
            tvUnmuteRetryTimer = window.setTimeout(() => tryAutoPlay(attempt + 1), 350);
            return;
          }

          video.muted = true;
          autoMutedRef.current = true;
          setIsMuted(true);
          setShowUnmuteNotice(true);
          video
            .play()
            .then(() => setIsPlaying(true))
            .catch(() => setIsPlaying(false));
        });
    };

    if (isHls && Hls.isSupported()) {
      const hlsConfig = buildResilientHlsConfig(isLive);

      if (activeSource.isProxied) {
        hlsConfig.loader = createProxyHlsLoader(streamUrl) as any;
        hlsConfig.fLoader = createProxyFragLoader(streamUrl) as any;
      }

      const hls = new Hls(hlsConfig);
      hlsRef.current = hls;
      hls.loadSource(streamUrl);
      hls.attachMedia(video);

      hls.on(Hls.Events.MANIFEST_PARSED, () => {
        setLoadingSafe(false);
        setStatusSafe(null);
        lastProgressAtRef.current = Date.now();
        tryAutoPlay(0);
      });

      hls.on(Hls.Events.ERROR, (_, data) => {
        if (!data.fatal) {
          if (
            data.details === Hls.ErrorDetails.BUFFER_STALLED_ERROR ||
            data.details === Hls.ErrorDetails.BUFFER_NUDGE_ON_STALL
          ) {
            setStatusSafe('Estabilizando...');
            if (!userPausedRef.current && video.paused) {
              video.play().catch(() => {});
            }
          }
          return;
        }

        switch (data.type) {
          case Hls.ErrorTypes.MEDIA_ERROR: {
            mediaErrorRecoveriesRef.current += 1;
            if (mediaErrorRecoveriesRef.current === 1) {
              hls.recoverMediaError();
            } else if (mediaErrorRecoveriesRef.current === 2) {
              hls.swapAudioCodec();
              hls.recoverMediaError();
            } else {
              triggerFailover(true);
            }
            break;
          }
          case Hls.ErrorTypes.NETWORK_ERROR: {
            const statusCode = data.response?.code;
            const isHardHttpFail =
              statusCode === 403 || statusCode === 404 || statusCode === 410 || statusCode === 451;
            const isImmediate =
              isHardHttpFail ||
              (!hasStartedPlayingRef.current &&
                (data.details === Hls.ErrorDetails.MANIFEST_LOAD_ERROR ||
                  data.details === Hls.ErrorDetails.MANIFEST_LOAD_TIMEOUT));
            triggerFailover(isImmediate);
            break;
          }
          default:
            triggerFailover(true);
            break;
        }
      });
    } else if (video.canPlayType('application/vnd.apple.mpegurl') && isHls) {
      video.src = streamUrl;
      video.addEventListener(
        'loadedmetadata',
        () => {
          setLoadingSafe(false);
          setStatusSafe(null);
          lastProgressAtRef.current = Date.now();
          tryAutoPlay(0);
        },
        { once: true }
      );
      video.addEventListener('error', () => triggerFailover(false), { once: true });
    } else {
      video.src = streamUrl;
      video.load();
      video.addEventListener('error', () => triggerFailover(false), { once: true });
      tryAutoPlay(0);
    }

    const watchdogId = window.setInterval(() => {
      const v = videoRef.current;
      if (!v || userPausedRef.current || isWaitingRetryRef.current) return;

      const now = Date.now();
      const stalledMs = now - lastProgressAtRef.current;

      if (
        hasStartedPlayingRef.current &&
        playingStableSinceRef.current !== null &&
        now - playingStableSinceRef.current > 10_000
      ) {
        failoverRef.current.retryInSource = 0;
        failoverRef.current.cycle = 1;
        mediaErrorRecoveriesRef.current = 0;
      }

      if (!hasStartedPlayingRef.current) {
        if (stalledMs >= PLAYER_RESILIENCE.INITIAL_CONNECT_TIMEOUT_MS) {
          triggerFailover(playableSources.length > 1);
        }
        return;
      }

      if (
        stalledMs >= PLAYER_RESILIENCE.STALL_SOFT_RECOVERY_MS &&
        now - softRecoveredAtRef.current > PLAYER_RESILIENCE.STALL_FAILOVER_MS
      ) {
        softRecoveredAtRef.current = now;
        setStatusSafe('Estabilizando...');
        const ahead = getBufferedAheadSeconds(v.buffered, v.currentTime);
        if (ahead > 0.5) {
          try {
            v.currentTime = v.currentTime + 0.25;
          } catch {}
        }
        if (hlsRef.current) {
          try {
            hlsRef.current.startLoad();
          } catch {}
        }
        if (v.paused && !userPausedRef.current) {
          v.play().catch(() => {});
        }
        return;
      }

      if (stalledMs >= PLAYER_RESILIENCE.STALL_FAILOVER_MS) {
        triggerFailover(false);
      }
    }, PLAYER_RESILIENCE.WATCHDOG_INTERVAL_MS);

    return () => {
      if (tvUnmuteRetryTimer) window.clearTimeout(tvUnmuteRetryTimer);
      window.clearInterval(watchdogId);
      clearRetryTimer();
      if (hlsRef.current) {
        hlsRef.current.destroy();
        hlsRef.current = null;
      }
    };
  }, [
    activeSource,
    currentSourceIndex,
    isLive,
    playableSources.length,
    retryTick,
    clearRetryTimer,
    triggerFailover,
    setLoadingSafe,
    setStatusSafe,
  ]);

  useEffect(() => {
    if (controlledFullscreen !== undefined) return;
    const onFsChange = () => setInternalFullscreen(Boolean(document.fullscreenElement));
    document.addEventListener('fullscreenchange', onFsChange);
    return () => document.removeEventListener('fullscreenchange', onFsChange);
  }, [controlledFullscreen]);

  const toggleFullscreen = useCallback(async () => {
    if (controlledToggleFullscreen) {
      controlledToggleFullscreen();
      return;
    }
    const el = containerRef.current;
    if (!el) return;
    try {
      if (!document.fullscreenElement) {
        await el.requestFullscreen();
      } else {
        await document.exitFullscreen();
      }
    } catch {
      setInternalFullscreen((v) => !v);
    }
  }, [controlledToggleFullscreen]);

  const handleVideoClick = () => {
    if (!isFullscreen) {
      void toggleFullscreen();
      return;
    }
    revealControls();
  };

  const togglePlayButton = () => {
    const video = videoRef.current;
    if (!video) return;
    if (video.paused) {
      userPausedRef.current = false;
      lastProgressAtRef.current = Date.now();
      video.play().catch(() => {});
    } else {
      userPausedRef.current = true;
      video.pause();
    }
    revealControls();
  };

  const toggleMute = () => {
    const video = videoRef.current;
    if (!video) return;
    const nextMuted = !video.muted;
    video.muted = nextMuted;
    userMutedRef.current = nextMuted;
    autoMutedRef.current = false;
    setIsMuted(nextMuted);
    if (!nextMuted) {
      video.volume = 1;
      setShowUnmuteNotice(false);
    }
    revealControls();
  };

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null;
      const tag = target?.tagName;
      if (tag === 'INPUT' || tag === 'TEXTAREA') return;

      if (e.key.toLowerCase() === 'f') {
        e.preventDefault();
        void toggleFullscreen();
        return;
      }

      if (e.key.toLowerCase() === 'm') {
        e.preventDefault();
        const video = videoRef.current;
        if (!video) return;
        const nextMuted = !video.muted;
        video.muted = nextMuted;
        userMutedRef.current = nextMuted;
        autoMutedRef.current = false;
        setIsMuted(nextMuted);
        if (!nextMuted) {
          video.volume = 1;
          setShowUnmuteNotice(false);
        }
        revealControls();
        return;
      }

      if (!isFullscreen || drawerOpen) return;

      const bar = containerRef.current?.querySelector('[data-player-controls="true"]');
      const inBar = Boolean(target && bar?.contains(target));
      const menu = bar?.querySelector('[data-source-menu]');
      const step = (list: HTMLElement[], by: number) => {
        const at = list.indexOf(target as HTMLElement);
        list[Math.min(list.length - 1, Math.max(0, at + by))]?.focus();
      };

      if (e.key === 'ArrowUp' || e.key === 'ArrowDown') {
        e.preventDefault();
        const by = e.key === 'ArrowDown' ? 1 : -1;
        if (menu) {
          step(Array.from(menu.querySelectorAll<HTMLElement>('button')), by);
          return;
        }
        target?.blur();
        if (by > 0) onNextChannel?.();
        else onPrevChannel?.();
        return;
      }

      if (e.key === 'ArrowRight' || (e.key === 'ArrowLeft' && inBar)) {
        e.preventDefault();
        if (menu) return;
        revealControls();
        const buttons = Array.from(bar?.querySelectorAll<HTMLElement>('button') || []);
        if (!inBar) buttons[0]?.focus();
        else step(buttons, e.key === 'ArrowRight' ? 1 : -1);
        return;
      }

      const ok = e.key === 'Enter' || e.key === ' ';
      if (channels.length > 0 && onSelectChannel && (e.key === 'ArrowLeft' || (ok && tag !== 'BUTTON'))) {
        e.preventDefault();
        setDrawerOpen(true);
      }
    };

    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [
    revealControls,
    toggleFullscreen,
    isFullscreen,
    drawerOpen,
    channels.length,
    onSelectChannel,
    onPrevChannel,
    onNextChannel,
    setDrawerOpen,
  ]);

  // Barra escondida não segura o foco: o próximo OK volta a abrir a lista.
  const barVisible =
    isFullscreen &&
    !drawerOpen &&
    (showControls || showSourceMenu || (!isPlaying && !isLoading && !displayError));
  useEffect(() => {
    if (barVisible) return;
    const focused = document.activeElement as HTMLElement | null;
    if (focused?.closest('[data-player-controls="true"]')) focused.blur();
  }, [barVisible]);

  const handleRetry = () => {
    clearRetryTimer();
    failoverRef.current = {
      sourceIndex: 0,
      sourceCount: playableSources.length,
      retryInSource: 0,
      cycle: 1,
    };
    setReconnectCountdown(null);
    setLoadingSafe(playableSources.length > 0);
    setErrorMsg(null);
    setStatusSafe('Reconectando...');
    setCurrentSourceIndex(0);
    setRetryTick((t) => t + 1);
  };

  const canOpenDrawer = isFullscreen && channels.length > 0 && Boolean(onSelectChannel);

  return (
    <div
      ref={containerRef}
      data-player-container="true"
      data-player-fullscreen={isFullscreen}
      data-theme="dark"
      onMouseMove={isFullscreen ? revealControls : undefined}
      onTouchStart={isFullscreen ? revealControls : undefined}
      className={`relative w-full bg-black text-label overflow-hidden select-none ${
        isFullscreen ? 'h-full' : 'aspect-video'
      }`}
    >
      <video
        ref={videoRef}
        playsInline
        poster="data:image/gif;base64,R0lGODlhAQABAIAAAAAAAP///yH5BAEAAAAALAAAAAABAAEAAAIBRAA7"
        onClick={handleVideoClick}
        onPlay={() => {
          setIsPlaying(true);
          lastProgressAtRef.current = Date.now();
        }}
        onPause={() => setIsPlaying(false)}
        onWaiting={() => {
          if (!userPausedRef.current && hasStartedPlayingRef.current) {
            setStatusSafe('Carregando...');
          }
        }}
        onPlaying={() => {
          setLoadingSafe(false);
          setStatusSafe(null);
          lastProgressAtRef.current = Date.now();
        }}
        onTimeUpdate={() => {
          const v = videoRef.current;
          if (!v) return;
          if (v.currentTime > lastTimeRef.current) {
            lastTimeRef.current = v.currentTime;
            lastProgressAtRef.current = Date.now();
            if (!hasStartedPlayingRef.current) {
              hasStartedPlayingRef.current = true;
              playingStableSinceRef.current = Date.now();
            }
            setLoadingSafe(false);
            setStatusSafe(null);
          }
        }}
        className="w-full h-full object-contain bg-black cursor-pointer"
      />

      {canOpenDrawer && onSelectChannel && (
        <FullscreenChannelDrawer
          open={drawerOpen}
          onClose={() => setDrawerOpen(false)}
          channels={channels}
          activeChannelId={activeChannelId}
          favorites={favorites}
          recentChannelIds={recentChannelIds}
          epgVersion={epgVersion}
          onSelectChannel={onSelectChannel}
          onToggleFavorite={onToggleFavorite}
        />
      )}

      {showUnmuteNotice && !displayError && (
        <button
          type="button"
          onClick={toggleMute}
          className="btn btn-main absolute right-3 top-3 z-30 h-10 px-4 text-[14px]"
        >
          <Icon name="volume_off" />
          Ativar som
        </button>
      )}

      {!isLoading && statusNotice && !displayError && !drawerOpen && (
        <div className="pointer-events-none absolute left-3 top-3 z-20 flex items-center gap-2 rounded-full border border-hair bg-surface px-3.5 py-2 text-[13px] font-medium">
          <span className="h-3.5 w-3.5 animate-spin rounded-full border-2 border-pill border-t-accent" />
          {statusNotice}
        </div>
      )}

      {isLoading && !displayError && (
        <div className="pointer-events-none absolute inset-0 z-20 flex flex-col items-center justify-center gap-3 bg-black/75 px-4 text-center">
          <span className="h-9 w-9 animate-spin rounded-full border-[3px] border-pill border-t-accent" />
          <p className="text-[15px] font-medium text-label-2">{statusNotice || title}</p>
        </div>
      )}

      {displayError && (
        <div className="absolute inset-0 z-30 flex flex-col items-center justify-center gap-3 bg-black p-5 text-center">
          <Icon name="error_outline" className="h-10 w-10 text-alert" />
          <div className="max-w-md">
            <h4 className="text-[19px] font-medium">Sem sinal</h4>
            {reconnectCountdown !== null && reconnectCountdown > 0 && (
              <p className="tnum mt-0.5 text-[15px] text-label-2">
                Nova tentativa em {reconnectCountdown} s
              </p>
            )}
          </div>
          <button type="button" onClick={handleRetry} className="btn btn-main">
            <Icon name="refresh" />
            Tentar agora
          </button>
        </div>
      )}

      {isFullscreen && (
        <div
          data-player-controls="true"
          className={`absolute inset-x-0 bottom-0 z-30 flex items-center gap-2.5 bg-gradient-to-t from-black to-transparent px-5 pb-[calc(16px+env(safe-area-inset-bottom))] pt-10 transition-opacity duration-150 tv:px-12 tv:pb-6 ${
            barVisible ? 'opacity-100' : 'pointer-events-none opacity-0'
          }`}
        >
          <button
            type="button"
            onClick={togglePlayButton}
            aria-label={isPlaying ? 'Pausar' : 'Reproduzir'}
            className="btn-round !border-transparent !bg-primary !text-white"
          >
            <Icon name={isPlaying ? 'pause' : 'play_arrow'} className="h-7 w-7" />
          </button>
          {onPrevChannel && (
            <button type="button" onClick={onPrevChannel} aria-label="Canal anterior" className="btn-round">
              <Icon name="chevron_left" className="h-7 w-7" />
            </button>
          )}
          {onNextChannel && (
            <button type="button" onClick={onNextChannel} aria-label="Próximo canal" className="btn-round">
              <Icon name="chevron_right" className="h-7 w-7" />
            </button>
          )}
          <button
            type="button"
            onClick={toggleMute}
            aria-label={isMuted ? 'Ativar som' : 'Silenciar'}
            className={`btn-round ${isMuted ? '!text-alert' : ''}`}
          >
            <Icon name={isMuted ? 'volume_off' : 'volume_up'} className="h-6 w-6" />
          </button>
          <span className="ml-1 hidden min-w-0 flex-1 truncate text-[19px] font-medium sm:block">
            {title}
          </span>
          <span className="flex-1 sm:hidden" />
          {canOpenDrawer && (
            <button type="button" onClick={() => setDrawerOpen(true)} className="btn btn-soft px-4">
              <Icon name="list" className="h-6 w-6" />
              Canais
            </button>
          )}
          {playableSources.length > 1 && (
            <SourcePicker
              control={{
                currentIndex: currentSourceIndex,
                total: playableSources.length,
                sources: playableSources.map((src) => ({ name: src.name })),
                selectSource: handleSelectSource,
              }}
              open={showSourceMenu}
              onOpenChange={setShowSourceMenu}
            />
          )}
          <button type="button" onClick={toggleFullscreen} aria-label="Sair da tela cheia" className="btn-round">
            <Icon name="fullscreen_exit" className="h-7 w-7" />
          </button>
        </div>
      )}
    </div>
  );
};
