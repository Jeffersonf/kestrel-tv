import type { HlsConfig } from 'hls.js';

export const PLAYER_RESILIENCE = {
  /** Tempo máximo sem avanço de vídeo ao abrir uma fonte antes de retry/troca */
  INITIAL_CONNECT_TIMEOUT_MS: 8_000,
  /** Tempo sem avanço de currentTime durante reprodução antes de tentar recuperar */
  STALL_SOFT_RECOVERY_MS: 4_500,
  /** Tempo sem avanço após recuperação leve antes de reconectar/trocar fonte */
  STALL_FAILOVER_MS: 9_000,
  /** Intervalo do watchdog de travamento */
  WATCHDOG_INTERVAL_MS: 1_500,
  /** Tentativas automáticas na mesma fonte antes de pular para a próxima */
  MAX_RETRIES_PER_SOURCE: 2,
  /** Ciclos completos pelas fontes antes de entrar em reconexão automática */
  MAX_SOURCE_CYCLES: 2,
  /** Contagem regressiva de reconexão automática caso todas as fontes falhem */
  AUTO_RECONNECT_DELAY_SEC: 10,
} as const;

export interface FailoverState {
  sourceIndex: number;
  sourceCount: number;
  retryInSource: number;
  cycle: number;
}

export type FailoverAction =
  | {
      type: 'retry-source';
      nextState: FailoverState;
      delayMs: number;
      notice: string;
    }
  | {
      type: 'switch-source';
      nextState: FailoverState;
      notice: string;
    }
  | {
      type: 'exhausted';
      nextState: FailoverState;
      message: string;
    };

/**
 * Decide de forma determinística se deve tentar novamente a fonte atual,
 * trocar para a próxima fonte disponível ou reiniciar o ciclo.
 */
export function computeNextFailoverAction(
  state: FailoverState,
  options?: { immediateSwitch?: boolean }
): FailoverAction {
  const { sourceIndex, sourceCount, retryInSource, cycle } = state;

  if (sourceCount <= 0) {
    return {
      type: 'exhausted',
      nextState: state,
      message: 'Nenhuma fonte reproduzível disponível para este canal.',
    };
  }

  // 1. Retry automático na mesma fonte (com backoff progressivo) quando não for erro fatal definitivo
  if (!options?.immediateSwitch && retryInSource < PLAYER_RESILIENCE.MAX_RETRIES_PER_SOURCE) {
    const nextRetry = retryInSource + 1;
    const delayMs = nextRetry * 1_000;
    return {
      type: 'retry-source',
      delayMs,
      nextState: {
        ...state,
        retryInSource: nextRetry,
      },
      notice: `Reconectando fonte ${sourceIndex + 1}/${sourceCount} (tentativa ${nextRetry}/${PLAYER_RESILIENCE.MAX_RETRIES_PER_SOURCE})...`,
    };
  }

  // 2. Troca automática para a próxima fonte disponível
  if (sourceIndex < sourceCount - 1) {
    const nextIdx = sourceIndex + 1;
    return {
      type: 'switch-source',
      nextState: {
        sourceIndex: nextIdx,
        sourceCount,
        retryInSource: 0,
        cycle,
      },
      notice: `Fonte instável — trocando para fonte ${nextIdx + 1} de ${sourceCount}...`,
    };
  }

  // 3. Novo ciclo automático pelas fontes (cobre quedas rápidas de rede/Wi-Fi na TV)
  if (cycle < PLAYER_RESILIENCE.MAX_SOURCE_CYCLES) {
    const nextCycle = cycle + 1;
    return {
      type: 'switch-source',
      nextState: {
        sourceIndex: 0,
        sourceCount,
        retryInSource: 0,
        cycle: nextCycle,
      },
      notice: `Reiniciando fontes (ciclo ${nextCycle}/${PLAYER_RESILIENCE.MAX_SOURCE_CYCLES})...`,
    };
  }

  return {
    type: 'exhausted',
    nextState: state,
    message: 'Todas as fontes falharam temporariamente. Tentando reconectar automaticamente...',
  };
}

/**
 * Calcula quantos segundos de buffer existem à frente do tempo atual do <video>.
 */
export function getBufferedAheadSeconds(
  buffered: { length: number; start: (i: number) => number; end: (i: number) => number },
  currentTime: number
): number {
  for (let i = 0; i < buffered.length; i++) {
    const start = buffered.start(i);
    const end = buffered.end(i);
    if (currentTime >= start - 0.5 && currentTime <= end + 0.5) {
      return Math.max(0, end - currentTime);
    }
  }
  return 0;
}

/**
 * Configuração otimizada do hls.js com buffer anti-travamento e políticas de retry.
 */
export function buildResilientHlsConfig(isLive: boolean): Partial<HlsConfig> {
  return {
    enableWorker: true,
    lowLatencyMode: false,
    // Buffer robusto para evitar engasgos em TVs e redes instáveis
    backBufferLength: 30,
    maxBufferLength: isLive ? 45 : 60,
    maxMaxBufferLength: isLive ? 90 : 120,
    maxBufferSize: 80 * 1000 * 1000,
    maxBufferHole: 1.0,
    highBufferWatchdogPeriod: 2,
    nudgeOffset: 0.2,
    nudgeMaxRetry: 8,
    // Folga segura atrás da borda ao vivo (~12–18s de buffer) para absorver oscilações
    liveSyncDurationCount: 5,
    liveMaxLatencyDurationCount: 14,
    startFragPrefetch: true,
    // Políticas de retry automático em nível de rede (manifest, playlist e segmentos)
    manifestLoadPolicy: {
      default: {
        maxTimeToFirstByteMs: 10_000,
        maxLoadTimeMs: 12_000,
        timeoutRetry: {
          maxNumRetry: 3,
          retryDelayMs: 600,
          maxRetryDelayMs: 3_000,
        },
        errorRetry: {
          maxNumRetry: 3,
          retryDelayMs: 700,
          maxRetryDelayMs: 3_500,
        },
      },
    },
    playlistLoadPolicy: {
      default: {
        maxTimeToFirstByteMs: 10_000,
        maxLoadTimeMs: 12_000,
        timeoutRetry: {
          maxNumRetry: 3,
          retryDelayMs: 600,
          maxRetryDelayMs: 3_000,
        },
        errorRetry: {
          maxNumRetry: 3,
          retryDelayMs: 700,
          maxRetryDelayMs: 3_500,
        },
      },
    },
    fragLoadPolicy: {
      default: {
        maxTimeToFirstByteMs: 10_000,
        maxLoadTimeMs: 16_000,
        timeoutRetry: {
          maxNumRetry: 4,
          retryDelayMs: 600,
          maxRetryDelayMs: 3_500,
        },
        errorRetry: {
          maxNumRetry: 4,
          retryDelayMs: 700,
          maxRetryDelayMs: 4_000,
        },
      },
    },
  };
}
