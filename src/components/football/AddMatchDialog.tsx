import React, { useEffect, useState } from 'react';
import type { Channel } from '../../types';
import type { CustomFootballMatchInput } from '../../services/footballService';
import { afterRender } from '../../hooks/useSpatialNav';
import { Icon } from '../common/Icon';

interface AddMatchDialogProps {
  channelOptions: Channel[];
  onSave: (input: CustomFootballMatchInput) => void;
  onClose: () => void;
}

function getDefaultDateTimeInput(): string {
  const now = new Date();
  now.setMinutes(0, 0, 0);
  if (now.getHours() < 20) now.setHours(21, 30);
  else now.setHours(now.getHours() + 1, 0);
  const pad = (n: number) => String(n).padStart(2, '0');
  return `${now.getFullYear()}-${pad(now.getMonth() + 1)}-${pad(now.getDate())}T${pad(now.getHours())}:${pad(now.getMinutes())}`;
}

export const AddMatchDialog: React.FC<AddMatchDialogProps> = ({
  channelOptions,
  onSave,
  onClose,
}) => {
  const [home, setHome] = useState('');
  const [away, setAway] = useState('');
  const [league, setLeague] = useState('');
  const [dateTime, setDateTime] = useState(getDefaultDateTimeInput);
  const [channelId, setChannelId] = useState(channelOptions[0]?.id || '');

  // Ao fechar, o controle volta para o botão que abriu a janela.
  const [opener] = useState(() => document.activeElement as HTMLElement | null);
  useEffect(() => () => afterRender(() => opener?.focus()), [opener]);

  const submit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!home.trim() || !away.trim()) return;
    const channel = channelOptions.find((c) => c.id === channelId);
    onSave({
      homeTeam: home.trim(),
      awayTeam: away.trim(),
      dateTime,
      league: league.trim() || 'Jogo marcado',
      channelId,
      channelName: channel?.name || 'Esportes',
    });
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-end justify-center bg-black/60 tv:items-center"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
      onKeyDown={(e) => {
        if (e.key === 'Escape') onClose();
      }}
    >
      <form
        role="dialog"
        aria-modal="true"
        aria-label="Marcar jogo"
        data-nav-modal
        onSubmit={submit}
        className="max-h-full w-full max-w-xl overflow-y-auto rounded-t-[28px] border border-hair bg-surface p-5 pb-[calc(20px+env(safe-area-inset-bottom))] tv:rounded-[28px]"
      >
        <div className="mb-4 flex items-center justify-between">
          <h2 className="text-[22px] font-medium">Marcar jogo</h2>
          <button type="button" onClick={onClose} aria-label="Fechar" className="btn-round">
            <Icon name="close" className="h-[22px] w-[22px]" />
          </button>
        </div>
        <div className="grid grid-cols-2 gap-2.5">
          <input autoFocus required value={home} onChange={(e) => setHome(e.target.value)} placeholder="Mandante" aria-label="Mandante" className="field" />
          <input required value={away} onChange={(e) => setAway(e.target.value)} placeholder="Visitante" aria-label="Visitante" className="field" />
          <input value={league} onChange={(e) => setLeague(e.target.value)} placeholder="Campeonato" aria-label="Campeonato" className="field col-span-2 tv:col-span-1" />
          <input type="datetime-local" required value={dateTime} onChange={(e) => setDateTime(e.target.value)} aria-label="Data e hora" className="field tnum col-span-2 tv:col-span-1" />
          <select value={channelId} onChange={(e) => setChannelId(e.target.value)} aria-label="Canal" className="field col-span-2">
            {channelOptions.map((ch) => (
              <option key={ch.id} value={ch.id}>
                {ch.name}
              </option>
            ))}
          </select>
        </div>
        <button type="submit" className="btn btn-main mt-4 h-12 w-full">
          Salvar
        </button>
      </form>
    </div>
  );
};
