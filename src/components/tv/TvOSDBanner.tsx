import React, { useState, useEffect } from 'react';
import { Tv } from 'lucide-react';
import type { Channel, ChannelEpgStatus } from '../../types';

interface TvOSDBannerProps {
  channel: Channel | null;
  channelNumber: number;
  epg?: ChannelEpgStatus;
  visible: boolean;
  inputNumber?: string | null;
}

function formatEpochTime(sec: number): string {
  return new Date(sec * 1000).toLocaleTimeString('pt-BR', {
    hour: '2-digit',
    minute: '2-digit',
  });
}

function getCurrentTimeLabel(): string {
  return new Date().toLocaleTimeString('pt-BR', {
    hour: '2-digit',
    minute: '2-digit',
  });
}

export const TvOSDBanner: React.FC<TvOSDBannerProps> = ({
  channel,
  channelNumber,
  epg,
  visible,
  inputNumber,
}) => {
  const [nowStr, setNowStr] = useState(getCurrentTimeLabel);

  useEffect(() => {
    const id = window.setInterval(() => {
      setNowStr(getCurrentTimeLabel());
    }, 15_000);
    return () => window.clearInterval(id);
  }, []);

  if (!channel && !inputNumber) return null;

  const isShown = visible || Boolean(inputNumber);

  return (
    <div
      className={`fixed bottom-20 md:bottom-7 left-1/2 -translate-x-1/2 w-[92%] max-w-xl z-50 pointer-events-none select-none transition-opacity duration-150 ${
        isShown ? 'opacity-100' : 'opacity-0'
      }`}
    >
      {/* Superfície sólida #1C1C1E sem blur (zero custo GPU na TV) */}
      <div className="bg-[#1c1c1e] border border-[#38383a] rounded-[22px] p-3.5 sm:p-4">
        <div className="flex items-center justify-between gap-3">
          <div className="flex items-center gap-3 min-w-0">
            <div className="px-2.5 py-1.5 rounded-xl bg-white text-black font-bold text-sm sm:text-base tnum shrink-0">
              {inputNumber ? `${inputNumber}_` : String(channelNumber).padStart(2, '0')}
            </div>

            {channel && (
              <div className="w-11 h-9 rounded-xl bg-[#2c2c2e] p-1 flex items-center justify-center shrink-0 overflow-hidden">
                {channel.logo ? (
                  <img
                    src={channel.logo}
                    alt=""
                    className="max-h-full max-w-full object-contain"
                    onError={(e) => {
                      (e.currentTarget as HTMLImageElement).style.display = 'none';
                    }}
                  />
                ) : (
                  <Tv className="w-4 h-4 text-[#a1a1a8]" aria-hidden="true" />
                )}
              </div>
            )}

            {channel && (
              <div className="min-w-0">
                <div className="flex items-center gap-2">
                  <span className="inline-flex items-center gap-1.5 text-[11px] font-medium text-[#30d158]">
                    <span className="w-1.5 h-1.5 rounded-full bg-[#30d158]" />
                    Ao vivo
                  </span>
                  <span className="text-[11px] text-[#a1a1a8] truncate">{channel.category}</span>
                </div>
                <p className="text-sm sm:text-base font-bold tracking-[-0.02em] text-white truncate">
                  {channel.name}
                </p>
                {epg?.current && (
                  <p className="text-xs text-[#a1a1a8] truncate">
                    <span className="text-white/90 font-medium tnum mr-1.5">
                      {formatEpochTime(epg.current.start)}–{formatEpochTime(epg.current.end)}
                    </span>
                    {epg.current.title}
                  </p>
                )}
              </div>
            )}
          </div>

          <div className="text-xs font-semibold text-[#a1a1a8] tnum px-2.5 py-1 rounded-xl bg-[#2c2c2e] shrink-0">
            {nowStr}
          </div>
        </div>

        {epg?.current && (
          <div className="mt-3 h-1 w-full bg-[#38383a] rounded-full overflow-hidden">
            <div
              className="h-full bg-white rounded-full"
              style={{ width: `${epg.progressPercent}%` }}
            />
          </div>
        )}
      </div>
    </div>
  );
};
