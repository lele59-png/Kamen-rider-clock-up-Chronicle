import React from 'react';
import { VolumeX } from 'lucide-react';
import { MUSIC_TRACKS } from '../game/audio';
import { MusicTrackId } from '../game/types';

interface MusicTrackPickerProps {
  selectedTrack: MusicTrackId;
  muted: boolean;
  compact?: boolean;
  onSelect: (trackId: MusicTrackId) => void;
}

export const MusicTrackPicker: React.FC<MusicTrackPickerProps> = ({
  selectedTrack,
  muted,
  compact = false,
  onSelect,
}) => {
  return (
    <div className={`flex flex-col ${compact ? 'gap-1.5' : 'gap-2.5'}`}>
      {MUSIC_TRACKS.map((track) => {
        const isSelected = selectedTrack === track.id;
        const isOff = track.id === 'off';
        const showBars = isSelected && !isOff && !muted;

        return (
          <button
            key={track.id}
            type="button"
            onClick={() => onSelect(track.id)}
            className={`flex w-full items-center justify-between gap-3 rounded-lg border text-left transition cursor-pointer ${
              compact ? 'px-3 py-2' : 'px-3.5 py-3'
            } ${
              isSelected
                ? 'bg-[#172338] text-white'
                : 'border-slate-700/80 bg-[#121A2B] text-slate-200 hover:border-slate-500 hover:bg-[#162033]'
            }`}
            style={
              isSelected
                ? {
                    borderColor: track.accentHex,
                    boxShadow: isOff ? undefined : `0 0 16px ${track.accentHex}38`,
                  }
                : undefined
            }
          >
            <div className="flex min-w-0 items-center gap-3">
              {/* Accent disc / equalizer indicator */}
              <div
                className={`flex shrink-0 items-end justify-center gap-[2px] rounded-md border border-white/15 bg-black/55 ${
                  compact ? 'h-8 w-8 p-1.5' : 'h-9 w-9 p-2'
                }`}
              >
                {isOff ? (
                  <VolumeX className="h-4 w-4 text-slate-400 m-auto" />
                ) : showBars ? (
                  <>
                    <span
                      className="animate-eq-bar w-[3px] h-full rounded-sm"
                      style={{ backgroundColor: track.accentHex, animationDelay: '0ms' }}
                    />
                    <span
                      className="animate-eq-bar w-[3px] h-full rounded-sm"
                      style={{ backgroundColor: track.accentHex, animationDelay: '180ms' }}
                    />
                    <span
                      className="animate-eq-bar w-[3px] h-full rounded-sm"
                      style={{ backgroundColor: track.accentHex, animationDelay: '340ms' }}
                    />
                  </>
                ) : (
                  <span
                    className="m-auto h-3 w-3 rounded-full"
                    style={{ backgroundColor: track.accentHex }}
                  />
                )}
              </div>

              <div className="min-w-0">
                <div className="flex items-center gap-2">
                  <span
                    className={`truncate font-display font-bold text-white ${
                      compact ? 'text-xs' : 'text-sm'
                    }`}
                  >
                    {track.title}
                  </span>
                  <span
                    className="shrink-0 font-display text-[9px] font-bold uppercase tracking-wider"
                    style={{ color: isOff ? '#94A3B8' : track.accentHex }}
                  >
                    {track.tag}
                  </span>
                </div>
                {!compact && (
                  <p className="mt-0.5 truncate text-[11px] text-slate-400">{track.subtitle}</p>
                )}
              </div>
            </div>

            <div className="flex shrink-0 items-center gap-2">
              {!isOff && (
                <span className="font-mono-num text-[10px] text-slate-400">
                  {track.bpm} BPM
                </span>
              )}
              {isSelected && (
                <span
                  className="font-display text-[10px] font-bold uppercase tracking-wide"
                  style={{ color: isOff ? '#CBD5E1' : track.accentHex }}
                >
                  {isOff ? 'Mati' : muted ? 'Senyap' : 'Aktif'}
                </span>
              )}
            </div>
          </button>
        );
      })}
    </div>
  );
};
