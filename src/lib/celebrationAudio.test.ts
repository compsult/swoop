import { afterEach, describe, expect, it, vi } from 'vitest';
import {
  playApplauseSound,
  primeCelebrationAudio,
  resetCelebrationAudioForTest,
} from './celebrationAudio';

describe('celebrationAudio', () => {
  afterEach(() => {
    resetCelebrationAudioForTest();
    vi.unstubAllGlobals();
  });

  it('degrades gracefully when AudioContext is unavailable', () => {
    vi.stubGlobal('window', {});
    expect(() => primeCelebrationAudio()).not.toThrow();
    const handle = playApplauseSound();
    expect(() => handle.stop()).not.toThrow();
  });

  it('schedules applause nodes and cleanly stops when Web Audio is available', () => {
    const startMock = vi.fn();
    const stopMock = vi.fn();
    const resumeMock = vi.fn().mockResolvedValue(undefined);

    const makeParam = () => ({
      value: 0.5,
      setValueAtTime: vi.fn(),
      linearRampToValueAtTime: vi.fn(),
      exponentialRampToValueAtTime: vi.fn(),
      cancelScheduledValues: vi.fn(),
    });

    class MockAudioContext {
      state: AudioContextState = 'suspended';
      sampleRate = 44100;
      currentTime = 1;
      destination = {};
      resume = resumeMock;
      createBuffer = vi.fn(() => ({
        getChannelData: () => new Float32Array(44100),
      }));
      createBufferSource = vi.fn(() => ({
        buffer: null,
        loop: false,
        playbackRate: makeParam(),
        connect: vi.fn(),
        start: startMock,
        stop: stopMock,
      }));
      createBiquadFilter = vi.fn(() => ({
        type: 'bandpass',
        frequency: makeParam(),
        Q: makeParam(),
        connect: vi.fn(),
      }));
      createGain = vi.fn(() => ({
        gain: makeParam(),
        connect: vi.fn(),
        disconnect: vi.fn(),
      }));
      createStereoPanner = vi.fn(() => ({
        pan: makeParam(),
        connect: vi.fn(),
      }));
    }

    vi.stubGlobal('window', {
      AudioContext: MockAudioContext,
      setTimeout: vi.fn((fn: () => void) => {
        fn();
        return 1;
      }),
    });

    primeCelebrationAudio();
    expect(resumeMock).toHaveBeenCalledTimes(1);

    const playback = playApplauseSound(1.2);
    expect(startMock.mock.calls.length).toBeGreaterThan(20);
    playback.stop();
    expect(stopMock).toHaveBeenCalled();
  });
});
