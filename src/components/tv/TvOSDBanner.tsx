import React from 'react';
import type { Channel, ChannelEpgStatus } from '../../types';
import { ChannelLogo } from '../common/ChannelLogo';

interface TvOSDBannerProps {
  channel: Channel | null;
  channelNumber: number;
  epg?: ChannelEpgStatus;
  visible: boolean;
  inputNumber?: string | null;
}

export const TvOSDBanner: React.FC<TvOSDBannerProps> = ({
  channel,
  channelNumber,
  epg,
  visible,
  inputNumber,
}) => {
  if (!visible) return null;

  if (inputNumber) {
    return (
      <div
        data-theme="dark"
        className="tnum pointer-events-none fixed right-6 top-6 z-[60] rounded-[20px] border border-hair bg-surface px-6 py-3 text-[40px] font-medium leading-none text-label"
      >
        {inputNumber}
      </div>
    );
  }

  if (!channel) return null;

  return (
    <div
      data-theme="dark"
      className="pointer-events-none fixed inset-x-4 bottom-24 z-30 mx-auto max-w-2xl rounded-[20px] border border-hair bg-surface p-4 text-label tv:inset-x-12"
    >
      <div className="flex items-center gap-4">
        <span className="tnum text-[34px] font-medium leading-none">{channelNumber}</span>
        <ChannelLogo src={channel.logo} className="h-12 w-[72px]" />
        <div className="min-w-0 flex-1">
          <p className="truncate text-[20px] font-medium leading-tight">{channel.name}</p>
          <p className="truncate text-[15px] text-label-2">
            {epg?.current ? epg.current.title : channel.category}
          </p>
        </div>
      </div>
      {epg?.current && (
        <div className="mt-3 h-1 overflow-hidden rounded-full bg-pill">
          <div className="h-full rounded-full bg-primary" style={{ width: `${epg.progressPercent}%` }} />
        </div>
      )}
    </div>
  );
};
