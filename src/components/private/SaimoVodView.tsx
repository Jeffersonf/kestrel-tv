import React, { useState, useEffect, useCallback, useMemo } from 'react';
import {
  ArrowLeft,
  Film,
  Tv,
  Search,
  Sparkles,
  ExternalLink,
  Play,
  AlertTriangle,
  X,
  Lock,
} from 'lucide-react';
import type { ChannelSource } from '../../types';
import {
  saimoVodService,
  SAIMO_VOD_BASE_URL,
  type SaimoVodMovie,
  type SaimoVodSeriesSummary,
  type SaimoVodEpisode,
  type SaimoVodNovidadeItem,
  type SaimoVodSearchEntry,
} from '../../services/saimoVodService';
import { VideoPlayer } from '../player/VideoPlayer';
import { HorizontalScrollStrip } from '../common/HorizontalScrollStrip';

interface SaimoVodViewProps {
  onBack: () => void;
  onLock?: () => void;
}

type VodSubTab = 'novidades' | 'search' | 'movies' | 'series';

const LETTERS = ['#', ...'ABCDEFGHIJKLMNOPQRSTUVWXYZ'.split('')];

interface ActiveVodPlayback {
  title: string;
  subtitle: string;
  versions: Record<string, ChannelSource[]>;
  activeVersion: string;
}

export const SaimoVodView: React.FC<SaimoVodViewProps> = ({ onBack, onLock }) => {
  const [subTab, setSubTab] = useState<VodSubTab>('novidades');
  const [letter, setLetter] = useState('A');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const [novidades, setNovidades] = useState<SaimoVodNovidadeItem[]>([]);
  const [movies, setMovies] = useState<SaimoVodMovie[]>([]);
  const [seriesList, setSeriesList] = useState<SaimoVodSeriesSummary[]>([]);
  const [searchQuery, setSearchQuery] = useState('');
  const [searchResults, setSearchResults] = useState<SaimoVodSearchEntry[]>([]);

  const [selectedSeries, setSelectedSeries] = useState<SaimoVodSeriesSummary | null>(null);
  const [episodes, setEpisodes] = useState<SaimoVodEpisode[]>([]);
  const [selectedSeason, setSelectedSeason] = useState<number>(1);
  const [loadingSeries, setLoadingSeries] = useState(false);

  const [playback, setPlayback] = useState<ActiveVodPlayback | null>(null);

  const handleSelectSubTab = useCallback((nextTab: VodSubTab) => {
    setSubTab(nextTab);
    setError(null);
    if (nextTab === 'series') {
      setSelectedSeries(null);
      setEpisodes([]);
    }
    setLoading(nextTab !== 'search');
  }, []);

  const handleSelectLetter = useCallback((nextLetter: string) => {
    setLetter(nextLetter);
    setError(null);
    setSelectedSeries(null);
    setEpisodes([]);
    setLoading(true);
  }, []);

  useEffect(() => {
    if (subTab === 'search') return;
    let cancelled = false;

    const run = async () => {
      try {
        if (subTab === 'novidades') {
          const items = await saimoVodService.getNovidades();
          if (!cancelled) setNovidades(items);
        } else if (subTab === 'movies') {
          const list = await saimoVodService.getMoviesByLetter(letter);
          if (!cancelled) setMovies(list);
        } else if (subTab === 'series') {
          const list = await saimoVodService.getSeriesByLetter(letter);
          if (!cancelled) setSeriesList(list);
        }
      } catch (err) {
        if (!cancelled) {
          setError(err instanceof Error ? err.message : 'Erro ao carregar catálogo Saimo VOD.');
        }
      } finally {
        if (!cancelled) setLoading(false);
      }
    };

    void run();
    return () => {
      cancelled = true;
    };
  }, [subTab, letter]);

  const handleRunSearch = useCallback(async () => {
    if (searchQuery.trim().length < 2) {
      setSearchResults([]);
      return;
    }
    setLoading(true);
    setError(null);
    try {
      const res = await saimoVodService.searchVod(searchQuery);
      setSearchResults(res);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Erro ao buscar no catálogo Saimo.');
    } finally {
      setLoading(false);
    }
  }, [searchQuery]);

  const playMovie = useCallback((movie: SaimoVodMovie) => {
    const versionKeys = Object.keys(movie.versions);
    const preferred = versionKeys.includes('dub') ? 'dub' : versionKeys[0];
    if (!preferred) return;
    setPlayback({
      title: movie.title,
      subtitle: 'Filme · Saimo VOD',
      versions: movie.versions,
      activeVersion: preferred,
    });
  }, []);

  const openSeries = useCallback(async (series: SaimoVodSeriesSummary) => {
    setSelectedSeries(series);
    setLoadingSeries(true);
    setError(null);
    try {
      const eps = await saimoVodService.getSeriesEpisodes(series.letter, series.chunk, series.title);
      setEpisodes(eps);
      const firstSeason = eps[0]?.season ?? 1;
      setSelectedSeason(firstSeason);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Erro ao carregar episódios da série.');
    } finally {
      setLoadingSeries(false);
    }
  }, []);

  const openFromTitleLookup = useCallback(
    async (title: string, type: 'movie' | 'series', targetLetter: string) => {
      setError(null);
      setLoading(true);
      try {
        const normalized = title.trim().toLowerCase();
        if (type === 'movie') {
          const list = await saimoVodService.getMoviesByLetter(targetLetter);
          const match =
            list.find((m) => m.title.toLowerCase() === normalized) ||
            list.find((m) => m.title.toLowerCase().includes(normalized));
          if (match) {
            playMovie(match);
          } else {
            setError(`Filme "${title}" não encontrado na letra ${targetLetter}.`);
          }
        } else {
          const list = await saimoVodService.getSeriesByLetter(targetLetter);
          const match =
            list.find((s) => s.title.toLowerCase() === normalized) ||
            list.find((s) => s.title.toLowerCase().includes(normalized));
          if (match) {
            setSubTab('series');
            setLetter(targetLetter);
            setSeriesList(list);
            await openSeries(match);
          } else {
            setError(`Série "${title}" não encontrada na letra ${targetLetter}.`);
          }
        }
      } catch (err) {
        setError(err instanceof Error ? err.message : 'Erro ao abrir título.');
      } finally {
        setLoading(false);
      }
    },
    [openSeries, playMovie]
  );

  const seasons = useMemo(() => {
    const set = new Set<number>();
    for (const ep of episodes) set.add(ep.season);
    return Array.from(set).sort((a, b) => a - b);
  }, [episodes]);

  const seasonEpisodes = useMemo(() => {
    const grouped = new Map<number, { episode: number; versions: Record<string, ChannelSource[]> }>();
    for (const ep of episodes) {
      if (ep.season !== selectedSeason) continue;
      let item = grouped.get(ep.episode);
      if (!item) {
        item = { episode: ep.episode, versions: {} };
        grouped.set(ep.episode, item);
      }
      item.versions[ep.version] = ep.sources;
    }
    return Array.from(grouped.values()).sort((a, b) => a.episode - b.episode);
  }, [episodes, selectedSeason]);

  const activeSources = playback ? playback.versions[playback.activeVersion] || [] : [];

  return (
    <div className="flex-1 min-h-0 w-full max-w-[1400px] mx-auto flex flex-col overflow-hidden">
      {/* Player VOD fixo no topo quando ativo (não some ao rolar) */}
      {playback && (
        <div className="shrink-0 bg-[#09090b] border-b border-white/[0.08] lg:px-5 lg:pt-3">
          <div className="max-w-3xl mx-auto lg:rounded-2xl overflow-hidden lg:border lg:border-white/[0.08] bg-zinc-900/70">
            <VideoPlayer
              key={`${playback.title}_${playback.activeVersion}`}
              title={playback.title}
              sources={activeSources}
              isLive={false}
            />
            <div className="px-3 py-2 flex items-center justify-between gap-2 flex-wrap">
              <div className="min-w-0">
                <h3 className="text-xs sm:text-sm font-bold text-white truncate">{playback.title}</h3>
                <p className="text-[10px] text-zinc-400">{playback.subtitle}</p>
              </div>
              <div className="flex items-center gap-1.5 flex-wrap">
                {Object.keys(playback.versions).map((ver) => (
                  <button
                    key={ver}
                    type="button"
                    onClick={() => setPlayback({ ...playback, activeVersion: ver })}
                    className={`h-7 px-2.5 rounded-lg text-[11px] font-semibold uppercase transition-all ${
                      playback.activeVersion === ver
                        ? 'bg-red-600 text-white'
                        : 'bg-zinc-950 text-zinc-300 border border-white/[0.08] hover:bg-zinc-800'
                    }`}
                  >
                    {ver === 'dub' ? 'Dublado' : ver === 'leg' ? 'Legendado' : ver}
                  </button>
                ))}
                <button
                  type="button"
                  onClick={() => setPlayback(null)}
                  className="h-7 px-2.5 rounded-lg bg-zinc-800 hover:bg-zinc-700 text-[11px] font-semibold text-zinc-200 flex items-center gap-1"
                >
                  <X className="w-3 h-3" />
                  <span>Fechar</span>
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Área rolável do catálogo VOD */}
      <div className="flex-1 min-h-0 overflow-y-auto overscroll-contain px-3 sm:px-5 py-3 space-y-4">
        {/* Cabeçalho */}
        <div className="flex items-center justify-between gap-2 flex-wrap bg-zinc-900/70 border border-white/[0.08] rounded-2xl px-3.5 py-2.5">
          <div className="flex items-center gap-2.5 min-w-0">
            <button
              type="button"
              onClick={onBack}
              className="h-8 px-3 rounded-xl bg-zinc-950 hover:bg-zinc-800 border border-white/[0.08] text-xs font-semibold text-zinc-200 flex items-center gap-1.5 transition-all active:scale-95"
            >
              <ArrowLeft className="w-3.5 h-3.5" />
              <span>Canais</span>
            </button>
            <div className="min-w-0">
              <h2 className="text-xs sm:text-sm font-bold text-white flex items-center gap-1.5 truncate">
                <Film className="w-4 h-4 text-red-500 shrink-0" />
                <span>Filmes & Séries Saimo</span>
              </h2>
            </div>
          </div>

          <div className="flex items-center gap-1.5">
            <a
              href={SAIMO_VOD_BASE_URL}
              target="_blank"
              rel="noopener noreferrer"
              className="h-8 px-2.5 rounded-xl bg-zinc-950 hover:bg-zinc-800 border border-white/[0.08] text-xs font-semibold text-zinc-300 inline-flex items-center gap-1"
            >
              <ExternalLink className="w-3.5 h-3.5" />
              <span className="hidden sm:inline">Site</span>
            </a>
            {onLock && (
              <button
                type="button"
                onClick={onLock}
                className="h-8 px-2.5 rounded-xl bg-red-600 hover:bg-red-500 text-xs font-semibold text-white inline-flex items-center gap-1"
              >
                <Lock className="w-3.5 h-3.5" />
                <span className="hidden sm:inline">Trancar</span>
              </button>
            )}
          </div>
        </div>

      {/* Sub-abas */}
      <div className="flex items-center gap-2 flex-wrap">
        {(
          [
            { id: 'novidades', label: 'Novidades', icon: Sparkles },
            { id: 'search', label: 'Buscar', icon: Search },
            { id: 'movies', label: 'Filmes A–Z', icon: Film },
            { id: 'series', label: 'Séries A–Z', icon: Tv },
          ] as const
        ).map(({ id, label, icon: Icon }) => {
          const active = subTab === id;
          return (
            <button
              key={id}
              type="button"
              onClick={() => handleSelectSubTab(id)}
              className={`h-9 px-3.5 rounded-xl text-xs font-semibold flex items-center gap-1.5 transition-all ${
                active
                  ? 'bg-red-600 text-white'
                  : 'bg-zinc-900/80 text-zinc-300 border border-white/[0.08] hover:bg-zinc-800'
              }`}
            >
              <Icon className="w-3.5 h-3.5" />
              <span>{label}</span>
            </button>
          );
        })}
      </div>

      {/* Erro */}
      {error && (
        <div className="flex items-center gap-2 p-3.5 rounded-xl bg-red-950/40 border border-red-500/30 text-xs text-red-200">
          <AlertTriangle className="w-4 h-4 text-red-400 shrink-0" />
          <span>{error}</span>
        </div>
      )}

      {/* Barra de busca */}
      {subTab === 'search' && (
        <form
          onSubmit={(e) => {
            e.preventDefault();
            void handleRunSearch();
          }}
          className="flex items-center gap-2"
        >
          <div className="relative flex-1">
            <Search className="w-4 h-4 text-zinc-500 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Digite o nome do filme ou série (mín. 2 letras)..."
              className="w-full h-10 pl-9 pr-3 bg-zinc-900 border border-zinc-800 rounded-xl text-xs text-zinc-100 placeholder-zinc-500 focus:outline-none focus:ring-2 focus:ring-red-600"
            />
          </div>
          <button
            type="submit"
            disabled={loading || searchQuery.trim().length < 2}
            className="h-10 px-4 rounded-xl bg-red-600 hover:bg-red-500 text-xs font-semibold text-white disabled:opacity-50"
          >
            Buscar
          </button>
        </form>
      )}

      {/* Seletor A-Z */}
      {(subTab === 'movies' || subTab === 'series') && (
        <HorizontalScrollStrip className="pb-1">
          {LETTERS.map((l) => (
            <button
              key={l}
              type="button"
              onClick={() => handleSelectLetter(l)}
              className={`min-w-[32px] h-8 px-2 rounded-lg text-xs font-semibold shrink-0 transition-all ${
                letter === l
                  ? 'bg-red-600 text-white'
                  : 'bg-zinc-900/80 text-zinc-400 border border-white/[0.08] hover:text-white'
              }`}
            >
              {l}
            </button>
          ))}
        </HorizontalScrollStrip>
      )}

      {/* Loading */}
      {loading && (
        <div className="py-10 flex items-center justify-center gap-2 text-xs text-zinc-400">
          <div className="w-5 h-5 border-2 border-red-600 border-t-transparent rounded-full animate-spin" />
          <span>Carregando catálogo Saimo VOD...</span>
        </div>
      )}

      {/* Conteúdo: Novidades */}
      {!loading && subTab === 'novidades' && (
        <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-6 gap-3">
          {novidades.map((item) => (
            <button
              key={`${item.type}_${item.title}`}
              type="button"
              onClick={() => void openFromTitleLookup(item.title, item.type, item.letter)}
              className="group text-left bg-zinc-900/70 hover:bg-zinc-800/80 border border-white/[0.08] rounded-xl overflow-hidden transition-all active:scale-95 flex flex-col"
            >
              <div className="aspect-[2/3] w-full bg-zinc-950 relative overflow-hidden">
                {item.posterUrl ? (
                  <img
                    src={item.posterUrl}
                    alt={item.title}
                    loading="lazy"
                    className="w-full h-full object-cover group-hover:scale-105 transition-transform"
                  />
                ) : (
                  <div className="w-full h-full flex items-center justify-center text-zinc-600">
                    <Film className="w-8 h-8" />
                  </div>
                )}
                {item.note && (
                  <span className="absolute top-2 left-2 px-2 py-0.5 rounded-md bg-black/75 text-[10px] font-semibold text-white">
                    {item.note}
                  </span>
                )}
                <span className="absolute bottom-2 right-2 px-1.5 py-0.5 rounded bg-red-600 text-[9px] font-bold uppercase text-white">
                  {item.type === 'series' ? 'Série' : 'Filme'}
                </span>
              </div>
              <div className="p-2.5">
                <p className="text-xs font-semibold text-zinc-100 line-clamp-2">{item.title}</p>
                {item.year && <p className="text-[10px] text-zinc-500 mt-0.5">{item.year}</p>}
              </div>
            </button>
          ))}
        </div>
      )}

      {/* Conteúdo: Busca */}
      {!loading && subTab === 'search' && (
        <div className="space-y-1.5">
          {searchResults.length === 0 ? (
            <p className="text-xs text-zinc-500 py-6 text-center">
              {searchQuery.trim().length >= 2
                ? 'Nenhum resultado encontrado.'
                : 'Pesquise por filmes ou séries do catálogo Saimo.'}
            </p>
          ) : (
            searchResults.map((entry, idx) => (
              <button
                key={`${entry.type}_${entry.title}_${idx}`}
                type="button"
                onClick={() => void openFromTitleLookup(entry.title, entry.type, entry.letter)}
                className="w-full text-left px-3.5 py-2.5 rounded-xl bg-zinc-900/70 hover:bg-zinc-800 border border-white/[0.08] flex items-center justify-between gap-3"
              >
                <div className="min-w-0">
                  <p className="text-xs font-semibold text-zinc-100 truncate">{entry.title}</p>
                  <p className="text-[10px] text-zinc-400">
                    {entry.type === 'series' ? 'Série' : 'Filme'}
                    {entry.year ? ` · ${entry.year}` : ''}
                  </p>
                </div>
                <Play className="w-4 h-4 text-red-500 shrink-0" />
              </button>
            ))
          )}
        </div>
      )}

      {/* Conteúdo: Filmes A-Z */}
      {!loading && subTab === 'movies' && (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2">
          {movies.slice(0, 240).map((m) => (
            <button
              key={m.id}
              type="button"
              onClick={() => playMovie(m)}
              className="text-left px-3.5 py-2.5 rounded-xl bg-zinc-900/70 hover:bg-zinc-800 border border-white/[0.08] flex items-center justify-between gap-2 transition-all"
            >
              <div className="min-w-0">
                <p className="text-xs font-semibold text-zinc-100 truncate">{m.title}</p>
                <p className="text-[10px] text-zinc-400 uppercase">
                  {Object.keys(m.versions).join(' · ')}
                </p>
              </div>
              <Play className="w-4 h-4 text-red-500 shrink-0" />
            </button>
          ))}
        </div>
      )}

      {/* Conteúdo: Séries A-Z */}
      {!loading && subTab === 'series' && !selectedSeries && (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2">
          {seriesList.slice(0, 240).map((s) => (
            <button
              key={s.id}
              type="button"
              onClick={() => void openSeries(s)}
              className="text-left px-3.5 py-2.5 rounded-xl bg-zinc-900/70 hover:bg-zinc-800 border border-white/[0.08] flex items-center justify-between gap-2 transition-all"
            >
              <div className="min-w-0">
                <p className="text-xs font-semibold text-zinc-100 truncate">{s.title}</p>
                <p className="text-[10px] text-zinc-400">
                  {s.year ? `${s.year} · ` : ''}
                  {s.episodeCount > 0 ? `${s.episodeCount} episódios` : 'Ver episódios'}
                </p>
              </div>
              <Tv className="w-4 h-4 text-red-500 shrink-0" />
            </button>
          ))}
        </div>
      )}

      {/* Episódios de uma série selecionada */}
      {subTab === 'series' && selectedSeries && (
        <div className="bg-zinc-900/60 border border-white/[0.08] rounded-2xl p-4 space-y-4">
          <div className="flex items-center justify-between gap-2 flex-wrap">
            <div>
              <h3 className="text-sm font-bold text-white">{selectedSeries.title}</h3>
              <p className="text-[11px] text-zinc-400">
                {selectedSeries.year || 'Série'} · {episodes.length} fontes de episódios
              </p>
            </div>
            <button
              type="button"
              onClick={() => {
                setSelectedSeries(null);
                setEpisodes([]);
              }}
              className="h-8 px-3 rounded-xl bg-zinc-950 hover:bg-zinc-800 border border-white/[0.08] text-xs font-semibold text-zinc-200"
            >
              Voltar às séries
            </button>
          </div>

          {loadingSeries ? (
            <p className="text-xs text-zinc-400 py-4">Carregando episódios...</p>
          ) : (
            <>
              <div className="flex items-center gap-1.5 flex-wrap">
                {seasons.map((season) => (
                  <button
                    key={season}
                    type="button"
                    onClick={() => setSelectedSeason(season)}
                    className={`h-8 px-3 rounded-xl text-xs font-semibold ${
                      selectedSeason === season
                        ? 'bg-red-600 text-white'
                        : 'bg-zinc-950 text-zinc-300 border border-white/[0.08]'
                    }`}
                  >
                    Temporada {season}
                  </button>
                ))}
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-2">
                {seasonEpisodes.map((ep) => {
                  const versionKeys = Object.keys(ep.versions);
                  const preferred = versionKeys.includes('dub') ? 'dub' : versionKeys[0];
                  return (
                    <button
                      key={ep.episode}
                      type="button"
                      onClick={() =>
                        setPlayback({
                          title: `${selectedSeries.title} · T${selectedSeason}E${String(ep.episode).padStart(2, '0')}`,
                          subtitle: `Temporada ${selectedSeason} · Episódio ${ep.episode}`,
                          versions: ep.versions,
                          activeVersion: preferred,
                        })
                      }
                      className="text-left px-3.5 py-2.5 rounded-xl bg-zinc-950 hover:bg-zinc-800 border border-white/[0.08] flex items-center justify-between gap-2"
                    >
                      <div>
                        <p className="text-xs font-semibold text-zinc-100">
                          Episódio {String(ep.episode).padStart(2, '0')}
                        </p>
                        <p className="text-[10px] text-zinc-400 uppercase">
                          {versionKeys.join(' · ')}
                        </p>
                      </div>
                      <Play className="w-4 h-4 text-red-500 shrink-0" />
                    </button>
                  );
                })}
              </div>
            </>
          )}
        </div>
      )}
      </div>
    </div>
  );
};
