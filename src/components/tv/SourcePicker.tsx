import React, { useEffect, useRef } from 'react';
import { Icon } from '../common/Icon';

export interface SourceControlState {
  currentIndex: number;
  total: number;
  sources: { name: string }[];
  selectSource: (idx: number) => void;
}

interface SourcePickerProps {
  control: SourceControlState;
  open: boolean;
  onOpenChange: (open: boolean) => void;
}

export const SourcePicker: React.FC<SourcePickerProps> = ({ control, open, onOpenChange }) => {
  const toggleRef = useRef<HTMLButtonElement>(null);
  const wasOpenRef = useRef(false);
  useEffect(() => {
    if (wasOpenRef.current && !open && document.activeElement === document.body) {
      toggleRef.current?.focus();
    }
    wasOpenRef.current = open;
  }, [open]);

  return (
  <div className="relative shrink-0">
    <button
      ref={toggleRef}
      type="button"
      aria-expanded={open}
      onClick={() => onOpenChange(!open)}
      className="btn btn-soft tnum px-4"
    >
      <Icon name="layers" />
      Fonte {control.currentIndex + 1}/{control.total}
    </button>

    {open && (
      <div
        data-nav-modal
        data-source-menu
        className="absolute bottom-[52px] right-0 z-40 max-h-56 w-64 overflow-y-auto rounded-[20px] border border-hair bg-surface p-1.5 text-label"
      >
        {control.sources.map((src, idx) => (
          <button
            key={`${src.name}_${idx}`}
            type="button"
            data-active={idx === control.currentIndex}
            autoFocus={idx === control.currentIndex}
            onClick={() => {
              control.selectSource(idx);
              onOpenChange(false);
            }}
            className="row min-h-[44px] px-3 text-[15px]"
          >
            <span className="key min-w-0 flex-1 truncate">{src.name}</span>
            {idx === control.currentIndex && <Icon name="check" className="key h-5 w-5" />}
          </button>
        ))}
      </div>
    )}
  </div>
  );
};
