/**
 * Synthesizes a warm, realistic crowd applause sound effect using the Web Audio API.
 * Works 100% offline with zero external audio files.
 */

type AudioContextCtor = typeof AudioContext;

let sharedAudioCtx: AudioContext | null = null;
let noiseBufferCache: AudioBuffer | null = null;
let noiseBufferSampleRate = 0;

function getAudioContextCtor(): AudioContextCtor | null {
  if (typeof window === 'undefined') return null;
  const win = window as Window & {
    AudioContext?: AudioContextCtor;
    webkitAudioContext?: AudioContextCtor;
  };
  return win.AudioContext ?? win.webkitAudioContext ?? null;
}

function getOrCreateAudioContext(): AudioContext | null {
  const Ctor = getAudioContextCtor();
  if (!Ctor) return null;
  if (!sharedAudioCtx || sharedAudioCtx.state === 'closed') {
    sharedAudioCtx = new Ctor();
  }
  return sharedAudioCtx;
}

function getNoiseBuffer(ctx: AudioContext): AudioBuffer {
  if (noiseBufferCache && noiseBufferSampleRate === ctx.sampleRate) {
    return noiseBufferCache;
  }
  const length = Math.max(1, Math.floor(ctx.sampleRate * 1.5));
  const buffer = ctx.createBuffer(1, length, ctx.sampleRate);
  const data = buffer.getChannelData(0);
  for (let i = 0; i < length; i++) {
    data[i] = Math.random() * 2 - 1;
  }
  noiseBufferCache = buffer;
  noiseBufferSampleRate = ctx.sampleRate;
  return buffer;
}

/**
 * Call inside a synchronous user gesture (e.g. clicking Save Scores or End Game)
 * so iOS Safari and strict mobile browsers unlock Web Audio playback.
 */
export function primeCelebrationAudio(): void {
  try {
    const ctx = getOrCreateAudioContext();
    if (ctx && ctx.state === 'suspended') {
      void ctx.resume();
    }
  } catch {
    // Ignore audio initialization failures in restricted environments
  }
}

export interface ApplausePlayback {
  stop: () => void;
}

export const DEFAULT_APPLAUSE_DURATION_SEC = 10;

/**
 * Plays a synthesized crowd applause sound effect (defaults to 10 seconds).
 * Uses one shared filter + stereo panner per virtual audience member for smooth,
 * low-CPU Web Audio playback even across long durations.
 * Returns a handle that smoothly stops playback if cancelled early.
 */
export function playApplauseSound(durationSec = DEFAULT_APPLAUSE_DURATION_SEC): ApplausePlayback {
  const noop: ApplausePlayback = { stop: () => {} };

  try {
    const ctx = getOrCreateAudioContext();
    if (!ctx) return noop;
    if (ctx.state === 'suspended') {
      void ctx.resume();
    }

    const now = ctx.currentTime + 0.02;
    const noiseBuffer = getNoiseBuffer(ctx);

    const masterGain = ctx.createGain();
    masterGain.gain.setValueAtTime(0.0001, now);
    masterGain.gain.linearRampToValueAtTime(0.55, now + Math.min(0.35, durationSec * 0.1));
    masterGain.gain.setValueAtTime(0.52, now + durationSec * 0.72);
    masterGain.gain.exponentialRampToValueAtTime(0.0001, now + durationSec);
    masterGain.connect(ctx.destination);

    const activeSources: AudioBufferSourceNode[] = [];

    // 1. Soft room-applause ambience bed so claps blend naturally
    const bedSource = ctx.createBufferSource();
    bedSource.buffer = noiseBuffer;
    bedSource.loop = true;

    const bedFilter = ctx.createBiquadFilter();
    bedFilter.type = 'bandpass';
    bedFilter.frequency.setValueAtTime(1250, now);
    bedFilter.Q.setValueAtTime(0.85, now);

    const bedGain = ctx.createGain();
    bedGain.gain.setValueAtTime(0.0001, now);
    bedGain.gain.linearRampToValueAtTime(0.14, now + Math.min(0.45, durationSec * 0.15));
    bedGain.gain.setValueAtTime(0.12, now + durationSec * 0.7);
    bedGain.gain.exponentialRampToValueAtTime(0.0001, now + durationSec * 0.96);

    bedSource.connect(bedFilter);
    bedFilter.connect(bedGain);
    bedGain.connect(masterGain);
    bedSource.start(now);
    bedSource.stop(now + durationSec + 0.05);
    activeSources.push(bedSource);

    // 2. Layered individual hand claps across virtual audience members
    const clapperCount = 14;
    const hasStereoPanner = typeof ctx.createStereoPanner === 'function';

    for (let person = 0; person < clapperCount; person++) {
      // Each person has a distinct hand resonance frequency, stereo position, and clapping tempo
      const personFreq = 850 + ((person * 137) % 1450);
      const personQ = 1.3 + (person % 4) * 0.35;
      const panValue = ((person / Math.max(1, clapperCount - 1)) * 2 - 1) * 0.72;
      const baseInterval = 0.155 + (person % 5) * 0.022;
      const personStart = now + (person % 7) * 0.045 + Math.random() * 0.06;
      const personEnd = now + durationSec * (0.76 + Math.random() * 0.22);

      const personFilter = ctx.createBiquadFilter();
      personFilter.type = 'bandpass';
      personFilter.frequency.setValueAtTime(personFreq, now);
      personFilter.Q.setValueAtTime(personQ, now);

      if (hasStereoPanner) {
        const panner = ctx.createStereoPanner();
        panner.pan.setValueAtTime(panValue, now);
        personFilter.connect(panner);
        panner.connect(masterGain);
      } else {
        personFilter.connect(masterGain);
      }

      let t = personStart;
      while (t < personEnd) {
        const clapDuration = 0.045 + Math.random() * 0.03;
        const clapSource = ctx.createBufferSource();
        clapSource.buffer = noiseBuffer;
        if (clapSource.playbackRate) {
          clapSource.playbackRate.setValueAtTime(0.88 + Math.random() * 0.26, t);
        }

        const clapGain = ctx.createGain();
        const peak = 0.16 + Math.random() * 0.14;
        clapGain.gain.setValueAtTime(0.0001, t);
        clapGain.gain.linearRampToValueAtTime(peak, t + 0.004);
        clapGain.gain.exponentialRampToValueAtTime(0.0001, t + clapDuration);

        clapSource.connect(clapGain);
        clapGain.connect(personFilter);

        const offset = Math.random() * 0.8;
        clapSource.start(t, offset, clapDuration + 0.01);
        activeSources.push(clapSource);

        // Slight natural human timing jitter and gradual slowdown at the tail
        const progress = (t - now) / durationSec;
        const slowdown = progress > 0.7 ? 1 + (progress - 0.7) * 0.9 : 1;
        t += baseInterval * slowdown * (0.85 + Math.random() * 0.3);
      }
    }

    let stopped = false;
    return {
      stop: () => {
        if (stopped) return;
        stopped = true;
        try {
          const stopAt = ctx.currentTime;
          masterGain.gain.cancelScheduledValues(stopAt);
          masterGain.gain.setValueAtTime(Math.max(0.0001, masterGain.gain.value), stopAt);
          masterGain.gain.exponentialRampToValueAtTime(0.0001, stopAt + 0.08);
          window.setTimeout(() => {
            for (const src of activeSources) {
              try {
                src.stop();
              } catch {
                // Already finished
              }
            }
            try {
              masterGain.disconnect();
            } catch {
              // Already disconnected
            }
          }, 100);
        } catch {
          // Ignore cleanup errors
        }
      },
    };
  } catch {
    return noop;
  }
}

export function resetCelebrationAudioForTest(): void {
  sharedAudioCtx = null;
  noiseBufferCache = null;
  noiseBufferSampleRate = 0;
}
