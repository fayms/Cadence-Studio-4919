import { useEffect, useRef, useState } from 'react';
import {
  Download,
  Pause,
  Play,
  RotateCcw,
  RotateCw,
  Volume2,
  VolumeX,
} from 'lucide-react';
import type { AudioTake } from '../types/tts';
import { formatDuration } from '../utils/ttsScript';
import { triggerFileDownload } from '../utils/fileHelpers';

interface AudioMasterPlayerProps {
  take: AudioTake | null;
  isSynthesizing: boolean;
}

const PLAYBACK_RATES = [0.85, 1, 1.15, 1.25, 1.5];

export function AudioMasterPlayer({ take, isSynthesizing }: AudioMasterPlayerProps) {
  const audioRef = useRef<HTMLAudioElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);

  const [isPlaying, setIsPlaying] = useState(false);
  const [currentTime, setCurrentTime] = useState(0);
  const [duration, setDuration] = useState(0);
  const [playbackRate, setPlaybackRate] = useState(1);
  const [isMuted, setIsMuted] = useState(false);
  const [peaks, setPeaks] = useState<number[]>([]);

  // Reset playback state and decode WAV waveform peaks when take changes
  useEffect(() => {
    setIsPlaying(false);
    setCurrentTime(0);
    setDuration(take?.durationSec ?? 0);

    if (!take?.audioUrl) {
      setPeaks([]);
      return;
    }

    let cancelled = false;
    const decodeWaveform = async () => {
      try {
        const res = await fetch(take.audioUrl!);
        const arrayBuffer = await res.arrayBuffer();
        const AudioCtx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
        if (!AudioCtx) return;
        const ctx = new AudioCtx();
        const audioBuffer = await ctx.decodeAudioData(arrayBuffer);
        const channel = audioBuffer.getChannelData(0);
        const barCount = 84;
        const blockSize = Math.max(1, Math.floor(channel.length / barCount));
        const sampled: number[] = [];

        for (let i = 0; i < barCount; i++) {
          let maxAmp = 0;
          const start = i * blockSize;
          const end = Math.min(channel.length, start + blockSize);
          for (let j = start; j < end; j += 4) {
            const val = Math.abs(channel[j]);
            if (val > maxAmp) maxAmp = val;
          }
          sampled.push(Math.max(0.08, Math.min(1, maxAmp)));
        }

        if (!cancelled) {
          setPeaks(sampled);
          if (Number.isFinite(audioBuffer.duration) && audioBuffer.duration > 0) {
            setDuration(audioBuffer.duration);
          }
        }
        await ctx.close();
      } catch {
        // Fallback evenly shaped studio profile if decodeAudioData is unavailable
        if (!cancelled) {
          setPeaks(
            Array.from({ length: 84 }, (_, i) =>
              Math.max(0.14, Math.min(0.9, 0.35 + Math.sin(i * 0.45) * 0.28 + Math.cos(i * 1.1) * 0.16)),
            ),
          );
        }
      }
    };

    void decodeWaveform();
    return () => {
      cancelled = true;
    };
  }, [take?.id, take?.audioUrl, take?.durationSec]);

  // Draw crisp studio waveform on canvas whenever peaks or playback position updates
  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const dpr = window.devicePixelRatio || 1;
    const width = canvas.clientWidth || 600;
    const height = canvas.clientHeight || 64;
    if (canvas.width !== Math.round(width * dpr) || canvas.height !== Math.round(height * dpr)) {
      canvas.width = Math.round(width * dpr);
      canvas.height = Math.round(height * dpr);
    }

    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.clearRect(0, 0, width, height);

    const bars = peaks.length > 0 ? peaks : Array.from({ length: 84 }, () => 0.12);
    const progress = duration > 0 ? Math.min(1, currentTime / duration) : 0;
    const slotWidth = width / bars.length;
    const barWidth = Math.max(2, slotWidth - 2.5);

    bars.forEach((amp, i) => {
      const x = i * slotWidth + (slotWidth - barWidth) / 2;
      const barHeight = Math.max(4, amp * (height - 10));
      const y = (height - barHeight) / 2;
      const ratio = i / bars.length;

      if (!take?.audioUrl) {
        ctx.fillStyle = '#E2E8F0';
      } else if (ratio <= progress) {
        ctx.fillStyle = '#2563EB';
      } else {
        ctx.fillStyle = '#CBD5E1';
      }

      ctx.beginPath();
      ctx.roundRect(x, y, barWidth, barHeight, 2);
      ctx.fill();
    });
  }, [peaks, currentTime, duration, take?.audioUrl]);

  const togglePlay = async () => {
    const el = audioRef.current;
    if (!el || !take?.audioUrl) return;
    if (isPlaying) {
      el.pause();
      setIsPlaying(false);
    } else {
      try {
        await el.play();
        setIsPlaying(true);
      } catch {
        setIsPlaying(false);
      }
    }
  };

  const seekBy = (deltaSec: number) => {
    const el = audioRef.current;
    if (!el || !take?.audioUrl) return;
    const next = Math.max(0, Math.min(duration || el.duration || 0, el.currentTime + deltaSec));
    el.currentTime = next;
    setCurrentTime(next);
  };

  const handleWaveformClick = (e: React.MouseEvent<HTMLCanvasElement>) => {
    const el = audioRef.current;
    const canvas = canvasRef.current;
    if (!el || !canvas || !take?.audioUrl || duration <= 0) return;
    const rect = canvas.getBoundingClientRect();
    const ratio = Math.max(0, Math.min(1, (e.clientX - rect.left) / rect.width));
    const targetTime = ratio * duration;
    el.currentTime = targetTime;
    setCurrentTime(targetTime);
  };

  const cycleRate = () => {
    const idx = PLAYBACK_RATES.indexOf(playbackRate);
    const nextRate = PLAYBACK_RATES[(idx + 1) % PLAYBACK_RATES.length];
    setPlaybackRate(nextRate);
    if (audioRef.current) {
      audioRef.current.playbackRate = nextRate;
    }
  };

  const toggleMute = () => {
    const next = !isMuted;
    setIsMuted(next);
    if (audioRef.current) {
      audioRef.current.muted = next;
    }
  };

  const handleDownloadWav = () => {
    if (!take?.audioUrl) return;
    const slug = (take.title || 'cadence-voiceover')
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/^-|-$/g, '');
    triggerFileDownload(take.audioUrl, `${slug || 'cadence-voiceover'}.wav`);
  };

  return (
    <section
      aria-label="Audio Master Player"
      className="rounded-xl border border-slate-200 bg-white"
    >
      {take?.audioUrl && (
        <audio
          ref={audioRef}
          src={take.audioUrl}
          onTimeUpdate={(e) => setCurrentTime(e.currentTarget.currentTime)}
          onLoadedMetadata={(e) => {
            if (Number.isFinite(e.currentTarget.duration) && e.currentTarget.duration > 0) {
              setDuration(e.currentTarget.duration);
            }
          }}
          onEnded={() => setIsPlaying(false)}
          onPause={() => setIsPlaying(false)}
          onPlay={() => setIsPlaying(true)}
          preload="metadata"
        />
      )}

      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-200 px-5 py-4">
        <div className="min-w-0">
          <h2 className="truncate text-base font-semibold text-slate-900">
            {take ? take.title : 'Audio Master'}
          </h2>
          <p className="mt-0.5 text-xs text-slate-500">
            {take
              ? `${take.voiceLabel} · ${take.language} · 24 kHz WAV`
              : 'Synthesized 24 kHz studio WAV master appears here'}
          </p>
        </div>

        <button
          type="button"
          disabled={!take?.audioUrl}
          onClick={handleDownloadWav}
          className="inline-flex h-9 items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 text-xs font-medium text-slate-700 whitespace-nowrap shrink-0 transition-colors hover:bg-slate-50 disabled:cursor-not-allowed disabled:opacity-45 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue-600"
        >
          <Download className="h-3.5 w-3.5" aria-hidden="true" />
          Download WAV
        </button>
      </div>

      <div className="p-5">
        {isSynthesizing ? (
          <div className="flex h-24 flex-col items-center justify-center rounded-lg bg-slate-50 text-center">
            <p className="text-sm font-medium text-slate-800">Rendering studio WAV audio...</p>
            <p className="mt-1 text-xs text-slate-500">
              Applying voice casting, pacing, and acoustic direction
            </p>
          </div>
        ) : (
          <div className="space-y-4">
            <div className="rounded-lg bg-slate-50/90 px-3 py-2">
              <canvas
                ref={canvasRef}
                data-testid="audio-waveform"
                onClick={handleWaveformClick}
                aria-label="Audio waveform scrubber"
                className={`h-16 w-full ${take?.audioUrl ? 'cursor-pointer' : 'cursor-default'}`}
              />
            </div>

            <div className="flex flex-wrap items-center justify-between gap-4">
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  disabled={!take?.audioUrl}
                  onClick={togglePlay}
                  aria-label={isPlaying ? 'Pause voiceover' : 'Play voiceover'}
                  className="inline-flex h-10 w-10 items-center justify-center rounded-lg bg-slate-900 text-white transition-colors hover:bg-slate-800 disabled:cursor-not-allowed disabled:opacity-40 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue-600"
                >
                  {isPlaying ? (
                    <Pause className="h-4 w-4" aria-hidden="true" />
                  ) : (
                    <Play className="h-4 w-4 translate-x-0.5" aria-hidden="true" />
                  )}
                </button>

                <button
                  type="button"
                  disabled={!take?.audioUrl}
                  onClick={() => seekBy(-10)}
                  aria-label="Rewind 10 seconds"
                  className="inline-flex h-9 w-9 items-center justify-center rounded-lg border border-slate-200 text-slate-600 hover:bg-slate-50 disabled:opacity-40"
                >
                  <RotateCcw className="h-4 w-4" aria-hidden="true" />
                </button>

                <button
                  type="button"
                  disabled={!take?.audioUrl}
                  onClick={() => seekBy(10)}
                  aria-label="Forward 10 seconds"
                  className="inline-flex h-9 w-9 items-center justify-center rounded-lg border border-slate-200 text-slate-600 hover:bg-slate-50 disabled:opacity-40"
                >
                  <RotateCw className="h-4 w-4" aria-hidden="true" />
                </button>
              </div>

              <div className="font-mono text-xs tabular-nums text-slate-600">
                <span>{formatDuration(currentTime)}</span>
                <span className="mx-1.5 text-slate-300">/</span>
                <span>{formatDuration(duration)}</span>
              </div>

              <div className="flex items-center gap-2">
                <button
                  type="button"
                  disabled={!take?.audioUrl}
                  onClick={cycleRate}
                  aria-label={`Playback speed ${playbackRate}x`}
                  className="h-9 min-w-[3.25rem] rounded-lg border border-slate-200 px-2.5 font-mono text-xs font-medium tabular-nums text-slate-700 hover:bg-slate-50 disabled:opacity-40"
                >
                  {playbackRate}x
                </button>

                <button
                  type="button"
                  disabled={!take?.audioUrl}
                  onClick={toggleMute}
                  aria-label={isMuted ? 'Unmute audio' : 'Mute audio'}
                  className="inline-flex h-9 w-9 items-center justify-center rounded-lg border border-slate-200 text-slate-600 hover:bg-slate-50 disabled:opacity-40"
                >
                  {isMuted ? (
                    <VolumeX className="h-4 w-4" aria-hidden="true" />
                  ) : (
                    <Volume2 className="h-4 w-4" aria-hidden="true" />
                  )}
                </button>
              </div>
            </div>
          </div>
        )}
      </div>
    </section>
  );
}
