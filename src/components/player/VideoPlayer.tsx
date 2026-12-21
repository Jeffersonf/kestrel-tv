import React, { useEffect, useRef, useState, useCallback, useMemo } from 'react';
import Hls from 'hls.js';
import {
  Play,
  Pause,
  Volume2,
  VolumeX,
  Maximize,
  Minimize,
  RefreshCw,
  AlertCircle,
  Layers,
  Check,
  ChevronLeft,
  ChevronRight,
  ExternalLink,
  Activity,
  Database,
  List,
  Clock,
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
}

function isAndroidTvWebView(): boolean {
  return typeof navigator !== 'undefined' && /KestrelTVApp/i.test(navigator.userAgent);
}

function formatCurrentClock(): string {
  return new Date().toLocaleTimeString('pt-BR', {
    hour: '2-digit',
    minute: '2-digit',
  });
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
}) => {
  const videoRef = useRef<HTMLVideoElement>(null);
  const containerRef = useRef<HTMLDivElement>(null);
  const hlsRef = useRef<Hls | null>(null);
  const controlsTimeoutRef = useRef<number | null>(null);
  const retryTimerRef = useRef<number | null>(null);

  // Refs de monitoramento contínuo anti-travamento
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
  const [volume, setVolume] = useState(1);
  const [isMuted, setIsMuted] = useState(false);
  const [showUnmuteNotice, setShowUnmuteNotice] = useState(false);
  const [internalFullscreen, setInternalFullscreen] = useState(false);
  const [internalDrawerOpen, setInternalDrawerOpen] = useState(false);
  const [isLoading, setIsLoading] = useState(() => playableSources.length > 0);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [statusNotice, setStatusNotice] = useState<string | null>(null);
  const [reconnectCountdown, setReconnectCountdown] = useState<number | null>(null);
  const [showControls, setShowControls] = useState(true);
  const [showSourceMenu, setShowSourceMenu] = useState(false);
  const [bandwidthKbps, setBandwidthKbps] = useState(0);
  const [bufferedSec, setBufferedSec] = useState(0);
  const [clockText, setClockText] = useState(formatCurrentClock);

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

  // Relógio em tempo real para HUD estilo UniTV na tela cheia
  useEffect(() => {
    const id = window.setInterval(() => setClockText(formatCurrentClock()), 20_000);
    return () => window.clearInterval(id);
  }, []);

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
    }, 3000);
  }, [showSourceMenu, displayError, drawerOpen]);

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
        setIsLoading(true);
        setErrorMsg(null);
        setReconnectCountdown(null);
        setStatusNotice(action.notice);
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
        setIsLoading(true);
        setErrorMsg(null);
        setReconnectCountdown(null);
        setStatusNotice(action.notice);
        if (action.nextState.sourceIndex === currentSourceIndex) {
          setRetryTick((t) => t + 1);
        } else {
          setCurrentSourceIndex(action.nextState.sourceIndex);
        }
        return;
      }

      clearRetryTimer();
      setIsLoading(false);
      setStatusNotice(null);
      setErrorMsg(action.message);
      setReconnectCountdown(PLAYER_RESILIENCE.AUTO_RECONNECT_DELAY_SEC);
    },
    [clearRetryTimer, currentSourceIndex, playableSources.length]
  );

  // Contagem regressiva automática quando todas as fontes falham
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
        setIsLoading(true);
        setStatusNotice('Reconectando canal...');
        setCurrentSourceIndex(0);
        setRetryTick((t) => t + 1);
      }, 0);
      return () => window.clearTimeout(id);
    }

    const timer = window.setTimeout(() => {
      setReconnectCountdown((prev) => (prev !== null ? prev - 1 : null));
    }, 1_000);
    return () => window.clearTimeout(timer);
  }, [reconnectCountdown, playableSources.length]);

  // Reconexão imediata quando a rede/Wi-Fi voltar
  useEffect(() => {
    const onOnline = () => {
      if (errorMsg || isLoading) {
        clearRetryTimer();
        failoverRef.current = {
          sourceIndex: 0,
          sourceCount: playableSources.length,
          retryInSource: 0,
          cycle: 1,
        };
        setErrorMsg(null);
        setReconnectCountdown(null);
        setIsLoading(true);
        setStatusNotice('Conexão restaurada — reconectando...');
        setCurrentSourceIndex(0);
        setRetryTick((t) => t + 1);
      }
    };
    window.addEventListener('online', onOnline);
    return () => window.removeEventListener('online', onOnline);
  }, [clearRetryTimer, errorMsg, isLoading, playableSources.length]);

  // Se o navegador bloqueou áudio automático, desmuta imediatamente na 1ª interação do controle remoto/teclado
  useEffect(() => {
    if (!showUnmuteNotice) return;
    const unmuteOnInteraction = () => {
      const v = videoRef.current;
      if (!v || !autoMutedRef.current) return;
      v.muted = false;
      v.volume = Math.max(v.volume, 0.8);
      autoMutedRef.current = false;
      setIsMuted(false);
      setShowUnmuteNotice(false);
    };
    window.addEventListener('keydown', unmuteOnInteraction, { once: true });
    return () => window.removeEventListener('keydown', unmuteOnInteraction);
  }, [showUnmuteNotice]);

  // Inicialização e controle do stream (HLS com buffer robusto / vídeo nativo)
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

    // No APK Android TV (ou quando usuário não silenciou), garante áudio ligado direto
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
          // AbortError ocorre durante troca rápida de canal/buffer — não muta o vídeo
          if (errName === 'AbortError') return;

          // No APK Android TV, tenta novamente com som antes de considerar mutar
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
        setIsLoading(false);
        setStatusNotice(null);
        lastProgressAtRef.current = Date.now();
        tryAutoPlay(0);
      });

      hls.on(Hls.Events.FRAG_LOADED, (_, data) => {
        setIsLoading(false);
        setStatusNotice(null);
        const stats = data?.frag?.stats;
        if (stats && stats.total > 0 && stats.loading?.end > stats.loading?.start) {
          const durationSec = (stats.loading.end - stats.loading.start) / 1000;
          if (durationSec > 0) {
            setBandwidthKbps(Math.round((stats.total * 8) / 1000 / durationSec));
          }
        }
      });

      hls.on(Hls.Events.ERROR, (_, data) => {
        if (!data.fatal) {
          if (
            data.details === Hls.ErrorDetails.BUFFER_STALLED_ERROR ||
            data.details === Hls.ErrorDetails.BUFFER_NUDGE_ON_STALL
          ) {
            setStatusNotice('Estabilizando buffer...');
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
              setStatusNotice('Recuperando decodificação...');
              hls.recoverMediaError();
            } else if (mediaErrorRecoveriesRef.current === 2) {
              setStatusNotice('Alternando codec de áudio...');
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
          setIsLoading(false);
          setStatusNotice(null);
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

    // Watchdog contínuo anti-travamento
    const watchdogId = window.setInterval(() => {
      const v = videoRef.current;
      if (!v || userPausedRef.current || isWaitingRetryRef.current) return;

      const ahead = getBufferedAheadSeconds(v.buffered, v.currentTime);
      setBufferedSec(Math.round(ahead));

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
        setStatusNotice('Estabilizando buffer...');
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
  ]);

  useEffect(() => {
    if (controlledFullscreen !== undefined) return;
    const onFsChange = () => setInternalFullscreen(Boolean(document.fullscreenElement));
    document.addEventListener('fullscreenchange', onFsChange);
    return () => document.removeEventListener('fullscreenchange', onFsChange);
  }, [controlledFullscreen]);

  const togglePlay = () => {
    if (isFullscreen && channels.length > 0 && onSelectChannel && !drawerOpen) {
      // Em tela cheia, clicar/OK sobre o vídeo abre/revela controles ou lista
      revealControls();
      return;
    }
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
      if (video.volume === 0) {
        video.volume = 1;
        setVolume(1);
      }
      setShowUnmuteNotice(false);
    }
    revealControls();
  };

  const handleVolumeChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const val = parseFloat(e.target.value);
    const video = videoRef.current;
    if (!video) return;
    video.volume = val;
    video.muted = val === 0;
    userMutedRef.current = val === 0;
    autoMutedRef.current = false;
    setVolume(val);
    setIsMuted(val === 0);
    if (val > 0) setShowUnmuteNotice(false);
  };

  const toggleFullscreen = useCallback(async () => {
    if (controlledToggleFullscreen) {
      controlledToggleFullscreen();
      revealControls();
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
    revealControls();
  }, [controlledToggleFullscreen, revealControls]);

  // Atalhos de TV no player: F (Tela cheia), M (Mudo), OK/Enter ou ← em Tela Cheia abre Drawer UniTV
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
        if (!nextMuted && video.volume === 0) {
          video.volume = 1;
          setVolume(1);
        }
        if (!nextMuted) setShowUnmuteNotice(false);
        revealControls();
        return;
      }

      // Em tela cheia (com drawer fechado), OK/Enter ou Seta Esquerda abre o menu lateral de canais estilo UniTV
      if (isFullscreen && !drawerOpen && channels.length > 0 && onSelectChannel) {
        const isButtonFocused = tag === 'BUTTON' && target?.closest('[data-player-controls="true"]');
        if (
          e.key === 'ArrowLeft' ||
          ((e.key === 'Enter' || e.key === ' ') && !isButtonFocused)
        ) {
          e.preventDefault();
          setDrawerOpen(true);
          return;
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
    setIsLoading(playableSources.length > 0);
    setErrorMsg(null);
    setStatusNotice('Reconectando canal...');
    setCurrentSourceIndex(0);
    setRetryTick((t) => t + 1);
  };

  const handleSelectSource = (idx: number) => {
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
    setIsLoading(true);
    setErrorMsg(null);
    setStatusNotice(`Conectando à fonte ${idx + 1}/${playableSources.length}...`);
  };

  const speedLabel =
    bandwidthKbps >= 1000
      ? `${(bandwidthKbps / 1000).toFixed(1)} Mb/s`
      : bandwidthKbps > 0
      ? `${bandwidthKbps} kb/s`
      : null;

  const canOpenDrawer = isFullscreen && channels.length > 0 && Boolean(onSelectChannel);

  return (
    <div
      ref={containerRef}
      data-player-container="true"
      onMouseMove={revealControls}
      onTouchStart={revealControls}
      className={`relative w-full bg-black overflow-hidden select-none group ${
        isFullscreen
          ? 'h-full rounded-none border-0'
          : 'aspect-video rounded-none md:rounded-2xl border-b md:border border-white/[0.1] md:shadow-2xl md:shadow-black/80'
      }`}
    >
      <video
        ref={videoRef}
        playsInline
        poster="data:image/gif;base64,R0lGODlhAQABAIAAAAAAAP///yH5BAEAAAAALAAAAAABAAEAAAIBRAA7"
        onClick={togglePlay}
        onPlay={() => {
          setIsPlaying(true);
          lastProgressAtRef.current = Date.now();
        }}
        onPause={() => setIsPlaying(false)}
        onWaiting={() => {
          if (!userPausedRef.current && hasStartedPlayingRef.current) {
            setStatusNotice('Carregando buffer...');
          }
        }}
        onPlaying={() => {
          setIsLoading(false);
          setStatusNotice(null);
          lastProgressAtRef.current = Date.now();
          revealControls();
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
            setIsLoading(false);
            setStatusNotice(null);
          }
        }}
        className="w-full h-full object-contain bg-black cursor-pointer"
      />

      {/* Drawer lateral sobreposto de canais estilo UniTV (apenas em Tela Cheia) */}
      {canOpenDrawer && onSelectChannel && (
        <FullscreenChannelDrawer
          open={drawerOpen}
          onClose={() => setDrawerOpen(false)}
          channels={channels}
          activeChannelId={activeChannelId}
          favorites={favorites}
          recentChannelIds={recentChannelIds}
          epgVersion={epgVersion}
          onSelectChannel={(ch) => {
            onSelectChannel(ch);
          }}
          onToggleFavorite={onToggleFavorite}
        />
      )}

      {/* HUD superior direito em Tela Cheia estilo UniTV (Relógio + Velocidade + Buffer) */}
      {isFullscreen && (showControls || drawerOpen) && !displayError && (
        <div className="absolute top-3.5 right-4 z-40 pointer-events-none flex items-center gap-2.5 px-3.5 py-1.5 rounded-xl bg-black/70 backdrop-blur-md border border-white/10 text-xs xl:text-sm font-mono tabular-nums text-zinc-100 shadow-lg">
          <span className="inline-flex items-center gap-1.5 font-bold">
            <Clock className="w-3.5 h-3.5 text-zinc-400" />
            {clockText}
          </span>
          {speedLabel && (
            <>
              <span className="text-zinc-600">·</span>
              <span className="inline-flex items-center gap-1 text-emerald-400 font-semibold">
                <Activity className="w-3.5 h-3.5" />
                {speedLabel}
              </span>
            </>
          )}
          {bufferedSec > 0 && (
            <>
              <span className="text-zinc-600">·</span>
              <span
                className={`inline-flex items-center gap-1 font-semibold ${
                  bufferedSec >= 6 ? 'text-sky-400' : 'text-amber-400'
                }`}
              >
                <Database className="w-3 h-3" />
                {bufferedSec}s
              </span>
            </>
          )}
        </div>
      )}

      {/* Aviso tátil quando navegador bloqueia som automático */}
      {showUnmuteNotice && !displayError && (
        <button
          type="button"
          onClick={toggleMute}
          className={`absolute ${
            isFullscreen ? 'top-14' : 'top-3'
          } right-3 z-30 h-9 px-3.5 rounded-xl bg-zinc-950/90 hover:bg-zinc-900 border border-white/15 text-xs font-semibold text-white flex items-center gap-2 shadow-lg transition-all active:scale-95`}
        >
          <VolumeX className="w-4 h-4 text-red-500" />
          <span>Ativar som</span>
        </button>
      )}

      {/* Aviso discreto de buffer / recuperação durante reprodução */}
      {!isLoading && statusNotice && !displayError && !drawerOpen && (
        <div className="absolute top-3 left-3 z-20 px-3 py-1.5 rounded-xl bg-zinc-950/85 backdrop-blur-md border border-white/10 text-[11px] font-medium text-zinc-200 flex items-center gap-2 pointer-events-none">
          <div className="w-3 h-3 rounded-full border-2 border-zinc-600 border-t-red-500 animate-spin" />
          <span>{statusNotice}</span>
        </div>
      )}

      {/* Indicador de carregamento inicial / troca de fonte */}
      {isLoading && !displayError && (
        <div className="absolute inset-0 z-20 flex flex-col items-center justify-center bg-black/60 pointer-events-none gap-2.5 px-4 text-center">
          <div className="w-8 h-8 rounded-full border-2 border-zinc-700 border-t-red-600 animate-spin" />
          <p className="text-xs font-medium text-zinc-200">
            {statusNotice || `Carregando ${title}...`}
          </p>
        </div>
      )}

      {/* Estado de erro com reconexão automática para TV */}
      {displayError && (
        <div className="absolute inset-0 z-30 flex flex-col items-center justify-center bg-zinc-950/95 p-5 text-center gap-3">
          <AlertCircle className="w-8 h-8 text-red-500" strokeWidth={1.75} />
          <div className="max-w-md space-y-1">
            <h4 className="text-sm font-semibold text-white">Falha na reprodução</h4>
            <p className="text-xs text-zinc-400">{displayError}</p>
            {reconnectCountdown !== null && reconnectCountdown > 0 && (
              <p className="text-xs font-mono text-red-400 pt-0.5 tabular-nums">
                Reconectando automaticamente em {reconnectCountdown}s...
              </p>
            )}
          </div>
          <div className="flex flex-wrap items-center justify-center gap-2 mt-1">
            <button
              type="button"
              onClick={handleRetry}
              className="h-9 px-4 rounded-xl bg-red-600 hover:bg-red-500 text-white text-xs font-semibold flex items-center gap-2 transition-all active:scale-95"
            >
              <RefreshCw className="w-3.5 h-3.5" />
              Tentar agora
            </button>
            {activeSource?.url && (
              <a
                href={activeSource.url}
                target="_blank"
                rel="noopener noreferrer"
                className="h-9 px-3.5 rounded-xl bg-zinc-900 hover:bg-zinc-800 border border-white/[0.08] text-zinc-200 text-xs font-semibold flex items-center gap-1.5 transition-all"
              >
                <ExternalLink className="w-3.5 h-3.5" />
                Abrir stream
              </a>
            )}
          </div>
        </div>
      )}

      {/* Barra de controles limpa (enxuta em 960px sem nunca cortar botões) */}
      <div
        data-player-controls="true"
        className={`absolute inset-x-0 bottom-0 z-30 bg-gradient-to-t from-black/90 via-black/55 to-transparent px-3 sm:px-4 pt-8 pb-2.5 transition-opacity duration-200 ${
          (showControls || !isPlaying || showSourceMenu) && !drawerOpen
            ? 'opacity-100'
            : 'opacity-0 pointer-events-none'
        }`}
      >
        <div className="flex items-center justify-between gap-2 min-w-0">
          {/* Esquerda: Play, Zapping CH-/CH+, Volume, Telemetria em telas amplas */}
          <div className="flex items-center gap-1.5 min-w-0">
            <button
              type="button"
              onClick={togglePlayButton}
              aria-label={isPlaying ? 'Pausar' : 'Reproduzir'}
              className="h-8 w-8 xl:h-9 xl:w-9 shrink-0 rounded-xl bg-zinc-900/90 hover:bg-zinc-800 border border-white/10 text-white flex items-center justify-center transition-all active:scale-95"
            >
              {isPlaying ? <Pause className="w-4 h-4" /> : <Play className="w-4 h-4 ml-0.5" />}
            </button>

            {onPrevChannel && (
              <button
                type="button"
                onClick={onPrevChannel}
                title="Canal anterior"
                aria-label="Canal anterior"
                className="h-8 w-8 xl:h-9 xl:w-9 shrink-0 rounded-xl bg-zinc-900/90 hover:bg-zinc-800 border border-white/10 text-zinc-200 flex items-center justify-center transition-all active:scale-95"
              >
                <ChevronLeft className="w-4 h-4" />
              </button>
            )}

            {onNextChannel && (
              <button
                type="button"
                onClick={onNextChannel}
                title="Próximo canal"
                aria-label="Próximo canal"
                className="h-8 w-8 xl:h-9 xl:w-9 shrink-0 rounded-xl bg-zinc-900/90 hover:bg-zinc-800 border border-white/10 text-zinc-200 flex items-center justify-center transition-all active:scale-95"
              >
                <ChevronRight className="w-4 h-4" />
              </button>
            )}

            <button
              type="button"
              onClick={toggleMute}
              aria-label={isMuted ? 'Ativar som' : 'Silenciar'}
              className="h-8 w-8 xl:h-9 xl:w-9 shrink-0 rounded-xl bg-zinc-900/90 hover:bg-zinc-800 border border-white/10 text-zinc-200 flex items-center justify-center transition-all active:scale-95"
            >
              {isMuted || volume === 0 ? (
                <VolumeX className="w-4 h-4 text-red-400" />
              ) : (
                <Volume2 className="w-4 h-4" />
              )}
            </button>

            <input
              type="range"
              min={0}
              max={1}
              step={0.05}
              value={isMuted ? 0 : volume}
              onChange={handleVolumeChange}
              aria-label="Volume"
              className="hidden xl:block w-16 accent-red-600 cursor-pointer shrink-0"
            />

            {!isFullscreen && bufferedSec > 0 && (
              <div
                title="Buffer de vídeo acumulado"
                className={`hidden xl:flex items-center gap-1 px-2 py-1 rounded-lg bg-zinc-900/80 border border-white/10 text-[11px] font-mono tabular-nums whitespace-nowrap shrink-0 ${
                  bufferedSec >= 6 ? 'text-sky-400' : 'text-amber-400'
                }`}
              >
                <Database className="w-3 h-3 shrink-0" />
                <span>{bufferedSec}s</span>
              </div>
            )}

            {!isFullscreen && speedLabel && (
              <div className="hidden xl:flex items-center gap-1.5 px-2 py-1 rounded-lg bg-zinc-900/80 border border-white/10 text-[11px] font-mono text-emerald-400 tabular-nums whitespace-nowrap shrink-0">
                <Activity className="w-3 h-3 shrink-0" />
                <span>{speedLabel}</span>
              </div>
            )}

            {isFullscreen && (
              <span className="hidden sm:inline-block ml-1.5 text-xs xl:text-sm font-bold text-white truncate">
                {title}
              </span>
            )}
          </div>

          {/* Direita: Canais (em Tela Cheia), Seletor de Fontes, Fullscreen */}
          <div className="flex items-center gap-1.5 shrink-0 relative">
            {canOpenDrawer && (
              <button
                type="button"
                onClick={() => setDrawerOpen(true)}
                className="h-8 xl:h-9 px-2.5 xl:px-3 rounded-xl bg-red-600 hover:bg-red-500 text-white text-xs font-semibold flex items-center gap-1.5 whitespace-nowrap shrink-0 shadow-sm shadow-red-600/30 transition-all active:scale-95"
              >
                <List className="w-3.5 h-3.5 shrink-0" />
                <span>Canais (OK)</span>
              </button>
            )}

            {playableSources.length > 0 && (
              <div className="relative shrink-0">
                <button
                  type="button"
                  onClick={() => setShowSourceMenu((v) => !v)}
                  className="h-8 xl:h-9 px-2.5 xl:px-3 rounded-xl bg-zinc-900/90 hover:bg-zinc-800 border border-white/10 text-[11px] xl:text-xs font-semibold text-zinc-200 flex items-center gap-1.5 whitespace-nowrap shrink-0 transition-all active:scale-95"
                >
                  <Layers className="w-3.5 h-3.5 text-red-500 shrink-0" />
                  <span className="tabular-nums">
                    Fonte {currentSourceIndex + 1}/{playableSources.length}
                  </span>
                </button>

                {showSourceMenu && (
                  <div className="absolute right-0 bottom-11 w-64 max-h-60 overflow-y-auto rounded-xl bg-zinc-950/95 backdrop-blur-md border border-white/10 p-1.5 shadow-2xl space-y-1 z-40">
                    {playableSources.map((src, idx) => (
                      <button
                        key={`${src.url}_${idx}`}
                        type="button"
                        onClick={() => handleSelectSource(idx)}
                        className={`w-full text-left px-2.5 py-2 rounded-lg text-xs flex items-center justify-between gap-2 transition-colors ${
                          idx === currentSourceIndex
                            ? 'bg-red-600/20 text-white font-semibold'
                            : 'text-zinc-300 hover:bg-zinc-900'
                        }`}
                      >
                        <span className="truncate">{src.name}</span>
                        {idx === currentSourceIndex && (
                          <Check className="w-3.5 h-3.5 text-red-500 shrink-0" />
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
              aria-label={isFullscreen ? 'Sair da tela cheia' : 'Tela cheia'}
              className="h-8 w-8 xl:h-9 xl:w-9 shrink-0 rounded-xl bg-zinc-900/90 hover:bg-zinc-800 border border-white/10 text-zinc-200 flex items-center justify-center transition-all active:scale-95"
            >
              {isFullscreen ? <Minimize className="w-4 h-4" /> : <Maximize className="w-4 h-4" />}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
