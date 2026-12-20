import React, { useState, useEffect, useMemo, useCallback, useRef } from 'react';
import {
  Lock,
  KeyRound,
  RefreshCw,
  Search,
  X,
  Tv,
  ChevronLeft,
  ChevronRight,
  PanelLeftClose,
  PanelLeftOpen,
  ExternalLink,
  ShieldAlert,
  Check,
  Film,
  SlidersHorizontal,
  Trash2,
  RotateCcw,
} from 'lucide-react';
import { privateAuthService } from '../../services/privateAuthService';
import {
  privateCatalogService,
  type PrivateChannel,
} from '../../services/privateCatalogService';
import { saimoVodService } from '../../services/saimoVodService';
import {
  PRIVATE_INDIVIDUAL_SOURCE_PACKS,
  PRIVATE_EXTERNAL_LINKS,
  getActiveSourcePacks,
  privateSourcesStorage,
} from '../../services/privateSourcesRegistry';
import { PrivateLockScreen } from './PrivateLockScreen';
import { SaimoVodView } from './SaimoVodView';
import { VideoPlayer } from '../player/VideoPlayer';
import { HorizontalScrollStrip } from '../common/HorizontalScrollStrip';

interface PrivateAreaViewProps {
  isUnlocked: boolean;
  onUnlockChange: (unlocked: boolean) => void;
}

const RENDER_CHUNK = 300;

function normalizeText(text: string): string {
  return text
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .trim();
}

export const PrivateAreaView: React.FC<PrivateAreaViewProps> = ({
  isUnlocked,
  onUnlockChange,
}) => {
  const [disabledSourceIds, setDisabledSourceIds] = useState<string[]>(() =>
    privateSourcesStorage.getDisabledSourceIds()
  );
  const [activePackId, setActivePackId] = useState<string>('all');
  const [channels, setChannels] = useState<PrivateChannel[]>([]);
  const [selectedChannel, setSelectedChannel] = useState<PrivateChannel | null>(null);
  const [loading, setLoading] = useState(false);
  const [progress, setProgress] = useState<{ done: number; total: number } | null>(null);
  const [error, setError] = useState<string | null>(null);

  const [searchQuery, setSearchQuery] = useState('');
  const [selectedCategory, setSelectedCategory] = useState('Todos');
  const [visibleLimit, setVisibleLimit] = useState(RENDER_CHUNK);
  const [isGuideOpen, setIsGuideOpen] = useState(true);

  const [showPinEditor, setShowPinEditor] = useState(false);
  const [showLinksMenu, setShowLinksMenu] = useState(false);
  const [showSourcesManager, setShowSourcesManager] = useState(false);
  const [currentPinInput, setCurrentPinInput] = useState('');
  const [newPinInput, setNewPinInput] = useState('');
  const [pinMsg, setPinMsg] = useState<{ type: 'ok' | 'err'; text: string } | null>(null);
  const [reloadTick, setReloadTick] = useState(0);

  const searchInputRef = useRef<HTMLInputElement>(null);

  const activeSourcePacks = useMemo(
    () => getActiveSourcePacks(disabledSourceIds),
    [disabledSourceIds]
  );

  const removedSourcePacks = useMemo(() => {
    const disabledSet = new Set(disabledSourceIds);
    return PRIVATE_INDIVIDUAL_SOURCE_PACKS.filter((p) => disabledSet.has(p.id));
  }, [disabledSourceIds]);

  const activePack = useMemo(
    () => activeSourcePacks.find((p) => p.id === activePackId) || activeSourcePacks[0],
    [activeSourcePacks, activePackId]
  );

  // Carrega os canais automaticamente assim que desbloqueia ou troca de pack
  useEffect(() => {
    if (!isUnlocked || activePack.isSaimoVod) return;

    let cancelled = false;
    const forceRefresh = reloadTick > 0;

    privateCatalogService
      .fetchMergedPlaylists(activePack.urls, {
        forceRefresh,
        onProgress: (partial, done, total) => {
          if (cancelled) return;
          setProgress({ done, total });
          if (partial.length > 0) {
            setChannels(partial);
            setSelectedChannel((prev) => {
              if (prev && partial.some((c) => c.id === prev.id)) return prev;
              return partial[0];
            });
            setLoading(false);
          }
        },
      })
      .then((finalList) => {
        if (cancelled) return;
        setChannels(finalList);
        setSelectedChannel((prev) => {
          if (prev) {
            const match = finalList.find((c) => c.id === prev.id);
            if (match) return match;
          }
          return finalList[0] || null;
        });
        if (finalList.length === 0) {
          setError('Nenhum canal disponível nesta fonte no momento.');
        } else {
          setError(null);
        }
      })
      .catch((err) => {
        if (!cancelled) {
          setError(err instanceof Error ? err.message : 'Erro ao carregar canais.');
        }
      })
      .finally(() => {
        if (!cancelled) {
          setLoading(false);
          setProgress(null);
        }
      });

    return () => {
      cancelled = true;
    };
  }, [isUnlocked, activePack, reloadTick]);

  const handleSelectPack = useCallback(
    (packId: string) => {
      setActivePackId(packId);
      setSelectedCategory('Todos');
      setSearchQuery('');
      setVisibleLimit(RENDER_CHUNK);
      setError(null);
      setShowLinksMenu(false);
      const pack = activeSourcePacks.find((p) => p.id === packId);
      if (pack && !pack.isSaimoVod) {
        setChannels([]);
        setSelectedChannel(null);
        setLoading(true);
        setProgress({ done: 0, total: pack.urls.length });
      }
    },
    [activeSourcePacks]
  );

  const handleRemoveSource = useCallback(
    (packId: string) => {
      const nextDisabled = privateSourcesStorage.disableSource(packId);
      setDisabledSourceIds(nextDisabled);
      const nextPacks = getActiveSourcePacks(nextDisabled);
      const nextActiveId = activePackId === packId ? 'all' : activePackId;
      const nextPack = nextPacks.find((p) => p.id === nextActiveId) || nextPacks[0];

      if (activePackId === packId) {
        setActivePackId('all');
        setSelectedCategory('Todos');
      }

      if (!nextPack.isSaimoVod) {
        setChannels([]);
        setSelectedChannel(null);
        setError(null);
        setLoading(nextPack.urls.length > 0);
        setProgress(nextPack.urls.length > 0 ? { done: 0, total: nextPack.urls.length } : null);
      }
    },
    [activePackId]
  );

  const handleRestoreSource = useCallback(
    (packId: string) => {
      const nextDisabled = privateSourcesStorage.restoreSource(packId);
      setDisabledSourceIds(nextDisabled);
      if (activePackId === 'all') {
        const nextAll = getActiveSourcePacks(nextDisabled)[0];
        setLoading(true);
        setProgress({ done: 0, total: nextAll.urls.length });
      }
    },
    [activePackId]
  );

  const handleRestoreAllSources = useCallback(() => {
    const nextDisabled = privateSourcesStorage.restoreAllSources();
    setDisabledSourceIds(nextDisabled);
    if (activePackId === 'all') {
      const nextAll = getActiveSourcePacks(nextDisabled)[0];
      setLoading(true);
      setProgress({ done: 0, total: nextAll.urls.length });
    }
  }, [activePackId]);

  const handleReload = useCallback(() => {
    setError(null);
    setLoading(true);
    setProgress({ done: 0, total: activePack.urls.length });
    setReloadTick((t) => t + 1);
  }, [activePack.urls.length]);

  const handleLock = useCallback(() => {
    privateAuthService.lockSession();
    privateCatalogService.clearCache();
    saimoVodService.clearCache();
    setChannels([]);
    setSelectedChannel(null);
    setActivePackId('all');
    setShowPinEditor(false);
    setShowLinksMenu(false);
    setShowSourcesManager(false);
    onUnlockChange(false);
  }, [onUnlockChange]);

  const handleUnlocked = useCallback(() => {
    const allPack = getActiveSourcePacks(privateSourcesStorage.getDisabledSourceIds())[0];
    setLoading(allPack.urls.length > 0);
    setProgress(allPack.urls.length > 0 ? { done: 0, total: allPack.urls.length } : null);
    setError(null);
    onUnlockChange(true);
  }, [onUnlockChange]);

  const handleChangePin = async (e: React.FormEvent) => {
    e.preventDefault();
    const res = await privateAuthService.changePin(currentPinInput, newPinInput);
    if (res.ok) {
      setPinMsg({ type: 'ok', text: 'PIN atualizado.' });
      setCurrentPinInput('');
      setNewPinInput('');
    } else {
      setPinMsg({ type: 'err', text: res.error || 'Erro ao alterar PIN.' });
    }
  };

  const handleResetPin = async () => {
    const res = await privateAuthService.resetPinToDefault(currentPinInput);
    if (res.ok) {
      setPinMsg({ type: 'ok', text: 'PIN restaurado para o padrão.' });
      setCurrentPinInput('');
      setNewPinInput('');
    } else {
      setPinMsg({ type: 'err', text: res.error || 'Informe o PIN atual.' });
    }
  };

  const categories = useMemo(() => {
    const counts = new Map<string, number>();
    for (const ch of channels) {
      counts.set(ch.category, (counts.get(ch.category) || 0) + 1);
    }
    return Array.from(counts.entries()).sort((a, b) => b[1] - a[1]);
  }, [channels]);

  const filteredChannels = useMemo(() => {
    let list = channels;
    if (selectedCategory !== 'Todos') {
      list = list.filter((c) => c.category === selectedCategory);
    }
    if (searchQuery.trim()) {
      const q = normalizeText(searchQuery);
      list = list.filter(
        (c) =>
          normalizeText(c.name).includes(q) ||
          normalizeText(c.category).includes(q) ||
          String(c.number || '') === q
      );
    }
    return list;
  }, [channels, selectedCategory, searchQuery]);

  const visibleRows = useMemo(() => {
    if (searchQuery.trim()) return filteredChannels.slice(0, RENDER_CHUNK);
    return filteredChannels.slice(0, visibleLimit);
  }, [filteredChannels, searchQuery, visibleLimit]);

  const activeChannel = selectedChannel || filteredChannels[0] || null;

  const currentIdx = useMemo(() => {
    if (!activeChannel) return 0;
    const idx = filteredChannels.findIndex((c) => c.id === activeChannel.id);
    return idx >= 0 ? idx : 0;
  }, [activeChannel, filteredChannels]);

  const handlePrev = useCallback(() => {
    if (filteredChannels.length === 0) return;
    const prevIdx = (currentIdx - 1 + filteredChannels.length) % filteredChannels.length;
    setSelectedChannel(filteredChannels[prevIdx]);
  }, [currentIdx, filteredChannels]);

  const handleNext = useCallback(() => {
    if (filteredChannels.length === 0) return;
    const nextIdx = (currentIdx + 1) % filteredChannels.length;
    setSelectedChannel(filteredChannels[nextIdx]);
  }, [currentIdx, filteredChannels]);

  if (!isUnlocked) {
    return <PrivateLockScreen onUnlocked={handleUnlocked} />;
  }

  if (activePack.isSaimoVod) {
    return (
      <SaimoVodView
        onBack={() => handleSelectPack('all')}
        onLock={handleLock}
      />
    );
  }

  return (
    <div className="flex-1 min-h-0 w-full max-w-[1600px] mx-auto lg:px-5 lg:py-4 flex flex-col lg:flex-row lg:gap-4 overflow-hidden">
      {/* Player SEMPRE fixo (topo no mobile, direita na TV/Desktop) */}
      <div className="shrink-0 lg:shrink lg:flex-1 min-w-0 flex flex-col lg:order-2 bg-[#09090b]">
        <div className="shrink-0">
          {activeChannel ? (
            <VideoPlayer
              key={`${activePack.id}_${activeChannel.id}`}
              title={activeChannel.name}
              sources={activeChannel.sources}
              isLive={!activePack.isVod}
              onPrevChannel={handlePrev}
              onNextChannel={handleNext}
              onToggleGuide={() => setIsGuideOpen((v) => !v)}
              isGuideOpen={isGuideOpen}
            />
          ) : (
            <div className="w-full aspect-video bg-zinc-950 border-b lg:border border-white/[0.08] lg:rounded-2xl flex flex-col items-center justify-center gap-2 text-zinc-400">
              {loading ? (
                <>
                  <div className="w-7 h-7 border-2 border-red-600 border-t-transparent rounded-full animate-spin" />
                  <p className="text-xs font-medium">
                    Carregando canais{progress ? ` (${progress.done}/${progress.total})` : '...'}
                  </p>
                </>
              ) : (
                <>
                  <Tv className="w-8 h-8 text-zinc-600" strokeWidth={1.5} />
                  <p className="text-xs font-medium">{error || 'Selecione um canal na lista'}</p>
                </>
              )}
            </div>
          )}
        </div>

        {/* Barra compacta do canal atual + controles rápidos (não ocupa espaço demais no mobile) */}
        <div className="px-3 sm:px-4 lg:px-0 py-2 lg:pt-3 border-b lg:border-b-0 border-white/[0.08] bg-[#09090b] shrink-0">
          <div className="lg:bg-zinc-900/70 lg:border lg:border-white/[0.08] lg:rounded-2xl lg:p-3.5 flex items-center justify-between gap-2">
            <div className="flex items-center gap-2 min-w-0 flex-1">
              {activeChannel && (
                <>
                  <span className="px-2 py-0.5 rounded-md bg-red-600/15 border border-red-600/30 text-red-400 font-mono font-bold text-[11px] tabular-nums shrink-0">
                    CH {String(activeChannel.number || currentIdx + 1).padStart(3, '0')}
                  </span>
                  <div className="min-w-0 flex-1">
                    <div className="flex items-center gap-2">
                      <h1 className="text-xs sm:text-sm font-bold tracking-tight text-white truncate">
                        {activeChannel.name}
                      </h1>
                      <span className="hidden sm:inline-flex px-2 py-0.5 rounded-md bg-zinc-800/80 text-[10px] font-medium text-zinc-300 shrink-0">
                        {activeChannel.category}
                      </span>
                    </div>
                    {activeChannel.requiresProxy && (
                      <p className="hidden lg:flex items-center gap-1 text-[11px] text-amber-400 mt-0.5">
                        <ShieldAlert className="w-3 h-3 shrink-0" />
                        <span>Stream HTTP — se falhar em HTTPS, ative Proxy em Ajustes.</span>
                      </p>
                    )}
                  </div>
                </>
              )}
            </div>

            <div className="flex items-center gap-1.5 shrink-0">
              <button
                type="button"
                onClick={handlePrev}
                disabled={filteredChannels.length === 0}
                className="h-8 px-2.5 rounded-lg bg-zinc-900 hover:bg-zinc-800 border border-white/[0.08] text-xs font-semibold text-zinc-200 flex items-center gap-0.5 disabled:opacity-40"
              >
                <ChevronLeft className="w-3.5 h-3.5" />
                <span className="hidden sm:inline">CH-</span>
              </button>
              <button
                type="button"
                onClick={handleNext}
                disabled={filteredChannels.length === 0}
                className="h-8 px-2.5 rounded-lg bg-zinc-900 hover:bg-zinc-800 border border-white/[0.08] text-xs font-semibold text-zinc-200 flex items-center gap-0.5 disabled:opacity-40"
              >
                <span className="hidden sm:inline">CH+</span>
                <ChevronRight className="w-3.5 h-3.5" />
              </button>

              {!isGuideOpen && (
                <button
                  type="button"
                  onClick={() => setIsGuideOpen(true)}
                  className="hidden lg:flex h-8 px-2.5 rounded-lg bg-zinc-900 hover:bg-zinc-800 border border-white/[0.08] text-xs font-semibold text-zinc-200 items-center gap-1"
                >
                  <PanelLeftOpen className="w-3.5 h-3.5" />
                  <span>Guia</span>
                </button>
              )}

              <button
                type="button"
                onClick={handleLock}
                title="Trancar área privada"
                className="h-8 px-2.5 rounded-lg bg-red-600 hover:bg-red-500 text-xs font-semibold text-white flex items-center gap-1"
              >
                <Lock className="w-3.5 h-3.5" />
                <span className="hidden sm:inline">Trancar</span>
              </button>
            </div>
          </div>
        </div>
      </div>

      {/* Lista de Canais com rolagem independente (não movimenta o player) */}
      <aside
        className={`${
          isGuideOpen ? 'flex' : 'flex lg:hidden'
        } flex-1 min-h-0 lg:flex-none lg:order-1 lg:w-[360px] xl:w-[390px] flex-col overflow-hidden bg-zinc-950 lg:bg-zinc-900/50 lg:border lg:border-white/[0.08] lg:rounded-2xl px-3 sm:px-4 lg:p-3.5 pt-2.5`}
      >
        {/* Cabeçalho do guia + ações discretas */}
        <div className="flex items-center justify-between gap-2 mb-2 shrink-0">
          <div className="flex items-center gap-2 min-w-0">
            <h2 className="text-xs font-bold uppercase tracking-wider text-zinc-400 truncate">
              Canais Privados
            </h2>
            <span className="text-[11px] font-mono text-zinc-500 tabular-nums shrink-0">
              ({filteredChannels.length})
            </span>
            {progress && progress.done < progress.total && (
              <span className="text-[10px] font-mono text-red-400 tabular-nums shrink-0">
                {progress.done}/{progress.total}
              </span>
            )}
          </div>

          <div className="flex items-center gap-1 shrink-0 relative">
            <button
              type="button"
              onClick={handleReload}
              title="Atualizar canais"
              className="h-7 w-7 rounded-lg flex items-center justify-center text-zinc-400 hover:text-white hover:bg-zinc-800 transition-colors"
            >
              <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} />
            </button>

            <button
              type="button"
              onClick={() => {
                setShowSourcesManager((v) => !v);
                setShowLinksMenu(false);
                setShowPinEditor(false);
              }}
              title="Gerenciar / Remover fontes"
              className={`h-7 w-7 rounded-lg flex items-center justify-center transition-colors ${
                showSourcesManager
                  ? 'bg-red-600/20 text-red-400'
                  : 'text-zinc-400 hover:text-white hover:bg-zinc-800'
              }`}
            >
              <SlidersHorizontal className="w-3.5 h-3.5" />
            </button>

            <button
              type="button"
              onClick={() => {
                setShowLinksMenu((v) => !v);
                setShowPinEditor(false);
                setShowSourcesManager(false);
              }}
              title="Sites & Links"
              className={`h-7 w-7 rounded-lg flex items-center justify-center transition-colors ${
                showLinksMenu ? 'bg-red-600/20 text-red-400' : 'text-zinc-400 hover:text-white hover:bg-zinc-800'
              }`}
            >
              <ExternalLink className="w-3.5 h-3.5" />
            </button>

            <button
              type="button"
              onClick={() => {
                setShowPinEditor((v) => !v);
                setShowLinksMenu(false);
                setShowSourcesManager(false);
                setPinMsg(null);
              }}
              title="Alterar PIN"
              className={`h-7 w-7 rounded-lg flex items-center justify-center transition-colors ${
                showPinEditor ? 'bg-red-600/20 text-red-400' : 'text-zinc-400 hover:text-white hover:bg-zinc-800'
              }`}
            >
              <KeyRound className="w-3.5 h-3.5" />
            </button>

            <button
              type="button"
              onClick={() => setIsGuideOpen(false)}
              title="Recolher guia"
              className="hidden lg:flex h-7 w-7 rounded-lg items-center justify-center text-zinc-400 hover:text-white hover:bg-zinc-800 transition-colors"
            >
              <PanelLeftClose className="w-4 h-4" />
            </button>
          </div>
        </div>

        {/* Popover discreto de Alterar PIN */}
        {showPinEditor && (
          <form
            onSubmit={(e) => void handleChangePin(e)}
            className="mb-2.5 p-2.5 rounded-xl bg-zinc-900 border border-white/[0.08] space-y-2 shrink-0"
          >
            <div className="flex items-center justify-between">
              <span className="text-[11px] font-semibold text-zinc-300">Alterar PIN</span>
              <button
                type="button"
                onClick={() => setShowPinEditor(false)}
                className="text-zinc-500 hover:text-white"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            </div>
            <div className="grid grid-cols-2 gap-1.5">
              <input
                type="password"
                inputMode="numeric"
                value={currentPinInput}
                onChange={(e) => setCurrentPinInput(e.target.value.replace(/\D/g, '').slice(0, 8))}
                placeholder="PIN atual"
                className="h-8 px-2.5 rounded-lg bg-zinc-950 border border-zinc-800 text-xs text-zinc-100"
              />
              <input
                type="password"
                inputMode="numeric"
                value={newPinInput}
                onChange={(e) => setNewPinInput(e.target.value.replace(/\D/g, '').slice(0, 8))}
                placeholder="Novo PIN"
                className="h-8 px-2.5 rounded-lg bg-zinc-950 border border-zinc-800 text-xs text-zinc-100"
              />
            </div>
            {pinMsg && (
              <p
                className={`text-[11px] flex items-center gap-1 ${
                  pinMsg.type === 'ok' ? 'text-emerald-400' : 'text-red-400'
                }`}
              >
                {pinMsg.type === 'ok' && <Check className="w-3 h-3" />}
                <span>{pinMsg.text}</span>
              </p>
            )}
            <div className="flex items-center gap-1.5">
              <button
                type="submit"
                className="h-7 px-3 rounded-lg bg-red-600 hover:bg-red-500 text-[11px] font-semibold text-white"
              >
                Salvar
              </button>
              {privateAuthService.hasCustomPin() && (
                <button
                  type="button"
                  onClick={() => void handleResetPin()}
                  className="h-7 px-2.5 rounded-lg bg-zinc-800 hover:bg-zinc-700 text-[11px] text-zinc-200"
                >
                  Restaurar padrão
                </button>
              )}
            </div>
          </form>
        )}

        {/* Painel compacto para remover ou restaurar fontes */}
        {showSourcesManager && (
          <div className="mb-2.5 p-2.5 rounded-xl bg-zinc-900 border border-white/[0.08] space-y-2.5 shrink-0 max-h-56 overflow-y-auto">
            <div className="flex items-center justify-between gap-2">
              <span className="text-[11px] font-semibold text-zinc-300">
                Gerenciar Fontes
              </span>
              <div className="flex items-center gap-2">
                {removedSourcePacks.length > 0 && (
                  <button
                    type="button"
                    onClick={handleRestoreAllSources}
                    className="text-[10px] font-semibold text-red-400 hover:text-red-300 inline-flex items-center gap-1"
                  >
                    <RotateCcw className="w-3 h-3" />
                    <span>Restaurar todas</span>
                  </button>
                )}
                <button
                  type="button"
                  onClick={() => setShowSourcesManager(false)}
                  className="text-zinc-500 hover:text-white"
                >
                  <X className="w-3.5 h-3.5" />
                </button>
              </div>
            </div>

            <div className="flex flex-wrap gap-1.5">
              {activeSourcePacks
                .filter((pack) => pack.removable)
                .map((pack) => (
                  <button
                    key={pack.id}
                    type="button"
                    onClick={() => handleRemoveSource(pack.id)}
                    title={`Remover ${pack.label}`}
                    className="px-2 py-1 rounded-lg bg-zinc-950 hover:bg-red-950/60 border border-white/[0.08] hover:border-red-500/40 text-[11px] font-medium text-zinc-200 inline-flex items-center gap-1.5 transition-colors"
                  >
                    <span>{pack.label}</span>
                    <Trash2 className="w-3 h-3 text-red-400" />
                  </button>
                ))}
            </div>

            {removedSourcePacks.length > 0 && (
              <div className="pt-2 border-t border-white/[0.08] space-y-1.5">
                <span className="text-[10px] uppercase tracking-wider text-zinc-500 font-semibold block">
                  Removidas (clique para restaurar)
                </span>
                <div className="flex flex-wrap gap-1.5">
                  {removedSourcePacks.map((pack) => (
                    <button
                      key={pack.id}
                      type="button"
                      onClick={() => handleRestoreSource(pack.id)}
                      className="px-2 py-1 rounded-lg bg-zinc-950/60 hover:bg-zinc-800 border border-dashed border-white/[0.12] text-[11px] text-zinc-400 hover:text-zinc-100 inline-flex items-center gap-1"
                    >
                      <RotateCcw className="w-2.5 h-2.5 text-emerald-400" />
                      <span>{pack.label}</span>
                    </button>
                  ))}
                </div>
              </div>
            )}
          </div>
        )}

        {/* Popover discreto de Links externos (Sites, Saimo, GitHub) */}
        {showLinksMenu && (
          <div className="mb-2.5 p-2.5 rounded-xl bg-zinc-900 border border-white/[0.08] space-y-2 shrink-0 max-h-48 overflow-y-auto">
            <div className="flex items-center justify-between">
              <span className="text-[11px] font-semibold text-zinc-300">Sites & Fontes Originais</span>
              <button
                type="button"
                onClick={() => setShowLinksMenu(false)}
                className="text-zinc-500 hover:text-white"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            </div>
            <div className="flex flex-wrap gap-1.5">
              {PRIVATE_EXTERNAL_LINKS.map((link) => (
                <a
                  key={link.id}
                  href={link.url}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="px-2 py-1 rounded-lg bg-zinc-950 hover:bg-zinc-800 border border-white/[0.08] text-[10px] font-medium text-zinc-300 inline-flex items-center gap-1"
                >
                  <span>{link.name}</span>
                  <ExternalLink className="w-2.5 h-2.5 text-zinc-500" />
                </a>
              ))}
            </div>
          </div>
        )}

        {/* Busca */}
        <div className="relative mb-2 shrink-0">
          <Search className="w-4 h-4 text-zinc-500 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
          <input
            ref={searchInputRef}
            type="text"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Buscar canal ou número..."
            className="w-full h-9 pl-9 pr-8 bg-zinc-900 border border-zinc-800 rounded-xl text-xs text-zinc-100 placeholder-zinc-500 focus:outline-none focus:ring-2 focus:ring-red-600 focus:border-transparent"
          />
          {searchQuery && (
            <button
              type="button"
              onClick={() => setSearchQuery('')}
              aria-label="Limpar busca"
              className="absolute right-2.5 top-1/2 -translate-y-1/2 text-zinc-500 hover:text-zinc-200"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          )}
        </div>

        {/* Pílulas de Fontes */}
        <HorizontalScrollStrip className="pb-2">
          {activeSourcePacks.map((pack) => {
            const active = activePackId === pack.id;
            return (
              <button
                key={pack.id}
                type="button"
                onClick={() => handleSelectPack(pack.id)}
                className={`h-7 px-2.5 rounded-lg text-[11px] font-semibold whitespace-nowrap inline-flex items-center gap-1 shrink-0 transition-all ${
                  active
                    ? 'bg-red-600 text-white'
                    : pack.isAdult
                    ? 'bg-red-950/40 text-red-300 border border-red-500/30 hover:bg-red-900/50'
                    : 'bg-zinc-900 text-zinc-400 hover:text-zinc-100 border border-white/[0.08]'
                }`}
              >
                {pack.isSaimoVod && <Film className="w-3 h-3" />}
                <span>{pack.label}</span>
              </button>
            );
          })}
        </HorizontalScrollStrip>

        {/* Pílulas de Categorias (quando há mais de 1 categoria) */}
        {categories.length > 1 && (
          <HorizontalScrollStrip className="pb-2">
            {['Todos', ...categories.slice(0, 30).map(([cat]) => cat)].map((cat) => {
              const active = selectedCategory === cat;
              return (
                <button
                  key={cat}
                  type="button"
                  onClick={() => {
                    setSelectedCategory(cat);
                    setVisibleLimit(RENDER_CHUNK);
                  }}
                  className={`h-7 px-2.5 rounded-lg text-[11px] font-medium whitespace-nowrap shrink-0 transition-all ${
                    active
                      ? 'bg-zinc-100 text-zinc-950 font-semibold'
                      : 'bg-zinc-950 text-zinc-400 hover:text-zinc-100 border border-white/[0.08]'
                  }`}
                >
                  {cat}
                </button>
              );
            })}
          </HorizontalScrollStrip>
        )}

        {/* Lista de Canais (ÚNICA área rolável — o player fica sempre visível!) */}
        <div
          data-channel-list="true"
          className="flex-1 min-h-0 overflow-y-auto overscroll-contain space-y-1.5 pr-0.5 pb-4"
        >
          {loading && channels.length === 0 ? (
            <div className="py-10 flex flex-col items-center justify-center gap-2 text-xs text-zinc-400">
              <div className="w-6 h-6 border-2 border-red-600 border-t-transparent rounded-full animate-spin" />
              <span>Carregando canais...</span>
            </div>
          ) : visibleRows.length === 0 ? (
            <div className="py-10 text-center text-xs text-zinc-500 border border-dashed border-white/[0.08] rounded-xl">
              {error || 'Nenhum canal encontrado para este filtro.'}
            </div>
          ) : (
            <>
              {visibleRows.map((ch) => {
                const isSelected = activeChannel?.id === ch.id;
                return (
                  <button
                    key={ch.id}
                    type="button"
                    onClick={() => setSelectedChannel(ch)}
                    className={`w-full text-left px-3 py-2 rounded-xl border transition-all flex items-center gap-2.5 ${
                      isSelected
                        ? 'bg-red-600/15 border-red-500/50 text-white'
                        : 'bg-zinc-900/60 hover:bg-zinc-800/80 border-white/[0.06] text-zinc-200'
                    }`}
                  >
                    <span className="text-[11px] font-mono text-zinc-500 w-7 shrink-0 tabular-nums">
                      {ch.number}
                    </span>

                    {ch.logo ? (
                      <img
                        src={ch.logo}
                        alt=""
                        loading="lazy"
                        className="w-7 h-7 rounded-lg object-contain bg-zinc-950 p-0.5 shrink-0"
                        onError={(e) => {
                          (e.currentTarget as HTMLImageElement).style.display = 'none';
                        }}
                      />
                    ) : (
                      <div className="w-7 h-7 rounded-lg bg-zinc-950 border border-white/[0.06] flex items-center justify-center text-zinc-500 shrink-0">
                        <Tv className="w-3.5 h-3.5" />
                      </div>
                    )}

                    <div className="min-w-0 flex-1">
                      <p className="text-xs font-semibold truncate">{ch.name}</p>
                      <p className="text-[10px] text-zinc-400 truncate">
                        {ch.category}
                        {ch.sources.length > 1 ? ` · ${ch.sources.length} fontes` : ''}
                      </p>
                    </div>

                    {ch.requiresProxy && (
                      <span
                        title="HTTP/Proxy"
                        className="px-1.5 py-0.5 rounded bg-amber-500/15 text-amber-300 text-[9px] font-mono shrink-0"
                      >
                        HTTP
                      </span>
                    )}
                  </button>
                );
              })}

              {!searchQuery.trim() && filteredChannels.length > visibleLimit && (
                <button
                  type="button"
                  onClick={() => setVisibleLimit((v) => v + RENDER_CHUNK)}
                  className="w-full h-10 mt-2 rounded-xl bg-zinc-900 hover:bg-zinc-800 border border-white/[0.08] text-xs font-semibold text-zinc-300"
                >
                  Carregar mais ({visibleLimit} de {filteredChannels.length})
                </button>
              )}
            </>
          )}
        </div>
      </aside>
    </div>
  );
};
