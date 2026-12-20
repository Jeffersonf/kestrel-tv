import React, { useState, useEffect, useCallback } from 'react';
import { Lock, Delete, ArrowRight, ShieldAlert } from 'lucide-react';
import { privateAuthService } from '../../services/privateAuthService';

interface PrivateLockScreenProps {
  onUnlocked: () => void;
}

const KEYPAD_DIGITS = ['1', '2', '3', '4', '5', '6', '7', '8', '9'];

export const PrivateLockScreen: React.FC<PrivateLockScreenProps> = ({ onUnlocked }) => {
  const [pin, setPin] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [isVerifying, setIsVerifying] = useState(false);
  const [lockoutSec, setLockoutSec] = useState(() =>
    Math.ceil(privateAuthService.getLockoutRemainingMs() / 1000)
  );

  useEffect(() => {
    if (lockoutSec <= 0) return;
    const timer = window.setInterval(() => {
      const rem = Math.ceil(privateAuthService.getLockoutRemainingMs() / 1000);
      setLockoutSec(rem);
      if (rem <= 0) setError(null);
    }, 500);
    return () => window.clearInterval(timer);
  }, [lockoutSec]);

  const submitPin = useCallback(
    async (value: string) => {
      if (isVerifying || lockoutSec > 0) return;
      const clean = value.trim();
      if (clean.length < 4) {
        setError('Digite pelo menos 4 dígitos.');
        return;
      }

      setIsVerifying(true);
      setError(null);
      try {
        const res = await privateAuthService.verifyPin(clean);
        if (res.ok) {
          setPin('');
          onUnlocked();
        } else {
          setPin('');
          setError(res.error || 'PIN incorreto.');
          if (res.lockoutMs) {
            setLockoutSec(Math.ceil(res.lockoutMs / 1000));
          }
        }
      } finally {
        setIsVerifying(false);
      }
    },
    [isVerifying, lockoutSec, onUnlocked]
  );

  const appendDigit = useCallback(
    (digit: string) => {
      if (isVerifying || lockoutSec > 0) return;
      setError(null);
      setPin((prev) => {
        if (prev.length >= 8) return prev;
        const next = prev + digit;
        // Auto-submit quando PIN padrão (4 dígitos) está ativo e usuário digitou 4 dígitos
        if (!privateAuthService.hasCustomPin() && next.length === 4) {
          void submitPin(next);
        }
        return next;
      });
    },
    [isVerifying, lockoutSec, submitPin]
  );

  const handleBackspace = useCallback(() => {
    if (isVerifying) return;
    setError(null);
    setPin((prev) => prev.slice(0, -1));
  }, [isVerifying]);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      const tag = (e.target as HTMLElement | null)?.tagName;
      if (tag === 'INPUT' || tag === 'TEXTAREA') return;

      if (/^[0-9]$/.test(e.key)) {
        e.preventDefault();
        appendDigit(e.key);
      } else if (e.key === 'Backspace') {
        e.preventDefault();
        handleBackspace();
      } else if (e.key === 'Enter') {
        e.preventDefault();
        void submitPin(pin);
      }
    };

    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [appendDigit, handleBackspace, pin, submitPin]);

  const dotCount = Math.max(4, pin.length);

  return (
    <div className="flex-1 w-full max-w-md mx-auto px-4 py-8 sm:py-12 flex items-center justify-center">
      <div className="w-full bg-zinc-900/80 border border-white/[0.08] rounded-2xl p-6 sm:p-7 space-y-6 shadow-xl shadow-black/40">
        <div className="text-center space-y-2">
          <div className="w-12 h-12 mx-auto rounded-2xl bg-red-600/15 border border-red-600/35 flex items-center justify-center text-red-500">
            <Lock className="w-5 h-5" strokeWidth={2} />
          </div>
          <h1 className="text-lg font-bold tracking-tight text-white">Área Privada</h1>
          <p className="text-xs text-zinc-400">
            Digite o PIN para acessar as fontes externas, playlists e catálogo Saimo VOD.
          </p>
        </div>

        {/* Indicador visual dos dígitos */}
        <div className="flex items-center justify-center gap-3 py-2" aria-label="PIN digitado">
          {Array.from({ length: dotCount }).map((_, idx) => {
            const filled = idx < pin.length;
            return (
              <div
                key={idx}
                className={`w-3.5 h-3.5 rounded-full border transition-all ${
                  filled
                    ? 'bg-red-500 border-red-400 scale-110 shadow-sm shadow-red-500/40'
                    : 'bg-zinc-950 border-zinc-700'
                }`}
              />
            );
          })}
        </div>

        {/* Erro / Bloqueio */}
        {error && (
          <div className="flex items-center justify-center gap-2 px-3 py-2 rounded-xl bg-red-950/60 border border-red-500/30 text-xs text-red-300 text-center">
            <ShieldAlert className="w-4 h-4 shrink-0 text-red-400" />
            <span>{lockoutSec > 0 ? `Muitas tentativas. Aguarde ${lockoutSec}s.` : error}</span>
          </div>
        )}

        {/* Teclado numérico amigável para TV e Mobile */}
        <div className="grid grid-cols-3 gap-2.5">
          {KEYPAD_DIGITS.map((digit) => (
            <button
              key={digit}
              type="button"
              disabled={isVerifying || lockoutSec > 0}
              onClick={() => appendDigit(digit)}
              className="h-13 py-3 rounded-xl bg-zinc-950 hover:bg-zinc-800 border border-white/[0.08] text-lg font-semibold text-zinc-100 tabular-nums transition-all active:scale-95 disabled:opacity-40"
            >
              {digit}
            </button>
          ))}

          <button
            type="button"
            disabled={isVerifying || pin.length === 0}
            onClick={handleBackspace}
            aria-label="Apagar dígito"
            className="h-13 py-3 rounded-xl bg-zinc-950 hover:bg-zinc-800 border border-white/[0.08] text-zinc-300 flex items-center justify-center transition-all active:scale-95 disabled:opacity-40"
          >
            <Delete className="w-5 h-5" />
          </button>

          <button
            type="button"
            disabled={isVerifying || lockoutSec > 0}
            onClick={() => appendDigit('0')}
            className="h-13 py-3 rounded-xl bg-zinc-950 hover:bg-zinc-800 border border-white/[0.08] text-lg font-semibold text-zinc-100 tabular-nums transition-all active:scale-95 disabled:opacity-40"
          >
            0
          </button>

          <button
            type="button"
            disabled={isVerifying || lockoutSec > 0 || pin.length < 4}
            onClick={() => void submitPin(pin)}
            aria-label="Confirmar PIN"
            className="h-13 py-3 rounded-xl bg-red-600 hover:bg-red-500 text-white flex items-center justify-center transition-all active:scale-95 disabled:opacity-40"
          >
            <ArrowRight className="w-5 h-5" />
          </button>
        </div>

        <p className="text-[11px] text-center text-zinc-500">
          Na TV/Desktop você também pode digitar direto no teclado ou controle remoto.
        </p>
      </div>
    </div>
  );
};
