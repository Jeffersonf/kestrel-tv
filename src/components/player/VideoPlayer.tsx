import React, { useEffect, useRef, useState, useCallback, useMemo } from 'react';
import Hls from 'hls.js';
import {
  Play,
  Pause,
  Volume2,
  VolumeX,
  Minimize,
  RefreshCw,
  AlertCircle,
  Layers,
  Check,
  ChevronLeft,
  ChevronRight,
  List,
} from 'lucide-react';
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

      if (isFullscreen && !drawerOpen && channels.length > 0 && onSelectChannel) {
        const isButtonFocused = tag === 'BUTTON' && target?.closest('[data-player-controls="true"]');
        if (
          e.key === 'ArrowLeft' ||
          ((e.key === 'Enter' || e.key === ' ') && !isButtonFocused)
        ) {
          e.preventDefault();
          setDrawerOpen(true);
        }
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
    setDrawerOpen,
  ]);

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
      onMouseMove={isFullscreen ? revealControls : undefined}
      onTouchStart={isFullscreen ? revealControls : undefined}
      className={`relative w-full bg-black overflow-hidden select-none ${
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
          className="absolute top-3 right-3 z-30 h-9 px-3.5 rounded-full bg-white text-black text-xs font-bold flex items-center gap-2"
        >
          <VolumeX className="w-4 h-4 text-[#e60128]" aria-hidden="true" />
          <span>Ativar som</span>
        </button>
      )}

      {!isLoading && statusNotice && !displayError && !drawerOpen && (
        <div className="absolute top-3 left-3 z-20 px-3 py-1.5 rounded-full bg-[#1c1c1e] border border-[#38383a] text-[11px] font-medium text-white flex items-center gap-2 pointer-events-none">
          <div className="w-3 h-3 rounded-full border-2 border-[#38383a] border-t-white animate-spin" />
          <span>{statusNotice}</span>
        </div>
      )}

      {isLoading && !displayError && (
        <div className="absolute inset-0 z-20 flex flex-col items-center justify-center bg-black/75 pointer-events-none gap-2.5 px-4 text-center">
          <div className="w-7 h-7 rounded-full border-2 border-[#38383a] border-t-white animate-spin" />
          <p className="text-xs font-medium text-[#a1a1a8]">
            {statusNotice || `Carregando ${title}...`}
          </p>
        </div>
      )}

      {displayError && (
        <div className="absolute inset-0 z-30 flex flex-col items-center justify-center bg-black/95 p-5 text-center gap-3">
          <AlertCircle className="w-8 h-8 text-[#ff4d63]" strokeWidth={1.75} aria-hidden="true" />
          <div className="max-w-md space-y-1">
            <h4 className="text-sm font-semibold text-white">Sinal indisponível</h4>
            <p className="text-xs text-[#a1a1a8]">{displayError}</p>
            {reconnectCountdown !== null && reconnectCountdown > 0 && (
              <p className="text-xs font-medium text-[#a1a1a8] pt-0.5 tnum">
                Reconectando em {reconnectCountdown}s
              </p>
            )}
          </div>
          <button
            type="button"
            onClick={handleRetry}
            className="h-10 px-5 rounded-full bg-white hover:bg-zinc-200 text-black text-xs font-bold flex items-center gap-2 transition-transform duration-150 active:scale-95"
          >
            <RefreshCw className="w-3.5 h-3.5" aria-hidden="true" />
            Tentar agora
          </button>
        </div>
      )}

      {/* Controles em tela cheia: botões redondos #1C1C1E (40px), ativo branco/preto (estilo Coruja) */}
      {isFullscreen && (
        <div
          data-player-controls="true"
          className={`absolute inset-x-0 bottom-0 z-30 bg-gradient-to-t from-black/90 via-black/45 to-transparent px-5 pt-10 pb-4 transition-opacity duration-150 ${
            (showControls || !isPlaying || showSourceMenu) && !drawerOpen
              ? 'opacity-100'
              : 'opacity-0 pointer-events-none'
          }`}
        >
          <div className="flex items-center justify-between gap-2 min-w-0">
            <div className="flex items-center gap-2 min-w-0">
              <button
                type="button"
                onClick={togglePlayButton}
                aria-label={isPlaying ? 'Pausar' : 'Reproduzir'}
                className="h-10 w-10 shrink-0 rounded-full bg-[#1c1c1e] hover:bg-[#2c2c2e] border border-[#38383a] text-white flex items-center justify-center transition-colors duration-150"
              >
                {isPlaying ? (
                  <Pause className="w-4 h-4" aria-hidden="true" />
                ) : (
                  <Play className="w-4 h-4 ml-0.5" aria-hidden="true" />
                )}
              </button>

              {onPrevChannel && (
                <button
                  type="button"
                  onClick={onPrevChannel}
                  aria-label="Canal anterior"
                  className="h-10 w-10 shrink-0 rounded-full bg-[#1c1c1e] hover:bg-[#2c2c2e] border border-[#38383a] text-white flex items-center justify-center transition-colors duration-150"
                >
                  <ChevronLeft className="w-4 h-4" aria-hidden="true" />
                </button>
              )}

              {onNextChannel && (
                <button
                  type="button"
                  onClick={onNextChannel}
                  aria-label="Próximo canal"
                  className="h-10 w-10 shrink-0 rounded-full bg-[#1c1c1e] hover:bg-[#2c2c2e] border border-[#38383a] text-white flex items-center justify-center transition-colors duration-150"
                >
                  <ChevronRight className="w-4 h-4" aria-hidden="true" />
                </button>
              )}

              <button
                type="button"
                onClick={toggleMute}
                aria-label={isMuted ? 'Ativar som' : 'Silenciar'}
                className={`h-10 w-10 shrink-0 rounded-full border flex items-center justify-center transition-colors duration-150 ${
                  isMuted
                    ? 'bg-[#1c1c1e] border-[#38383a] text-[#ff4d63]'
                    : 'bg-white border-white text-black'
                }`}
              >
                {isMuted ? (
                  <VolumeX className="w-4 h-4" aria-hidden="true" />
                ) : (
                  <Volume2 className="w-4 h-4" aria-hidden="true" />
                )}
              </button>

              <span className="ml-1.5 text-sm font-bold tracking-[-0.02em] text-white truncate">
                {title}
              </span>
            </div>

            <div className="flex items-center gap-2 shrink-0 relative">
              {canOpenDrawer && (
                <button
                  type="button"
                  onClick={() => setDrawerOpen(true)}
                  className="h-10 px-4 rounded-full bg-white hover:bg-zinc-200 text-black text-xs font-bold flex items-center gap-1.5 whitespace-nowrap shrink-0 transition-transform duration-150 active:scale-95"
                >
                  <List className="w-4 h-4" aria-hidden="true" />
                  <span>Canais</span>
                </button>
              )}

              {playableSources.length > 1 && (
                <div className="relative shrink-0">
                  <button
                    type="button"
                    onClick={() => setShowSourceMenu((v) => !v)}
                    className="h-10 px-3.5 rounded-full bg-[#1c1c1e] hover:bg-[#2c2c2e] border border-[#38383a] text-xs font-semibold text-white flex items-center gap-1.5 whitespace-nowrap transition-colors duration-150"
                  >
                    <Layers className="w-3.5 h-3.5 text-[#a1a1a8]" aria-hidden="true" />
                    <span className="tnum">
                      Fonte {currentSourceIndex + 1}/{playableSources.length}
                    </span>
                  </button>

                  {showSourceMenu && (
                    <div className="absolute right-0 bottom-12 w-60 max-h-56 overflow-y-auto rounded-[18px] bg-[#1c1c1e] border border-[#38383a] p-1.5 space-y-1 z-40">
                      {playableSources.map((src, idx) => (
                        <button
                          key={`${src.url}_${idx}`}
                          type="button"
                          onClick={() => handleSelectSource(idx)}
                          className={`w-full text-left px-3 py-2 rounded-xl text-xs flex items-center justify-between gap-2 transition-colors duration-150 ${
                            idx === currentSourceIndex
                              ? 'bg-white text-black font-semibold'
                              : 'text-white hover:bg-[#2c2c2e]'
                          }`}
                        >
                          <span className="truncate">{src.name}</span>
                          {idx === currentSourceIndex && (
                            <Check className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                          )}
                        </button>
                      ))}
                    </div>
                  )}
                </div>
              )}

              <button
                type="button"
                onClick={toggleFullscreen}
                aria-label="Sair da tela cheia"
                className="h-10 w-10 shrink-0 rounded-full bg-[#1c1c1e] hover:bg-[#2c2c2e] border border-[#38383a] text-white flex items-center justify-center transition-colors duration-150"
              >
                <Minimize className="w-4 h-4" aria-hidden="true" />
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
