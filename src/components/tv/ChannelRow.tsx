import React from 'react';
import type { Channel } from '../../types';
import { ChannelLogo } from '../common/ChannelLogo';
import { Icon } from '../common/Icon';

interface ChannelRowProps {
  channel: Channel;
  number: number;
  program?: string;
  isActive: boolean;
  onSelect: (channel: Channel) => void;
}

export const ChannelRow: React.FC<ChannelRowProps> = React.memo(
  ({ channel, number, program, isActive, onSelect }) => (
    <button
      type="button"
      data-active={isActive}
      data-active-channel={isActive || undefined}
      onClick={() => onSelect(channel)}
      className="row min-h-[56px] px-2.5 py-2"
    >
      <ChannelLogo src={channel.logo} />
      <span className="sub tnum min-w-[20px] shrink-0 text-right text-[13px]">{number}</span>
      <span className="min-w-0 flex-1">
        <span className="key block truncate text-[15px] font-medium leading-tight">
          {channel.name}
        </span>
        {program && <span className="sub mt-0.5 block truncate text-[13px] leading-tight">{program}</span>}
      </span>
      {isActive && <Icon name="graphic_eq" className="key h-5 w-5" />}
    </button>
  )
);
