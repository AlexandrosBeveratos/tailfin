import { getRadioStation } from '@/config/radio.catalog';
import type { RadioPlaybackState, RadioStationId, RadioStatus } from '@/contracts';
import type { StudioPlayer } from './studio';

export interface CabinRadioController {
  setRadioStation(id: RadioStationId): void;
  setRadioVolume(volume: number): void;
  getRadioState(): RadioStatus;
}

export interface CabinRadioInternal extends CabinRadioController {
  syncMuteAndPlayback(muted: boolean): void;
  dispose(): void;
}

export function createCabinRadio(
  getMuted: () => boolean,
  onStateChange: () => void,
  openStudio: () => StudioPlayer | null,
): CabinRadioInternal {
  let disposed = false;
  let radioElement: HTMLAudioElement | null = null;
  let studio: StudioPlayer | null = null;
  let selected: RadioStationId = 'off';
  let volume = 0.55;
  let state: RadioPlaybackState = 'off';
  let request = 0;
  let waitTimer: number | undefined;

  const publish = (next: RadioPlaybackState) => {
    if (disposed) return;
    state = next;
    onStateChange();
  };
  function disconnect() {
    request++;
    window.clearTimeout(waitTimer);
    waitTimer = undefined;
    studio?.stop();
    if (radioElement) {
      radioElement.pause();
      radioElement.removeAttribute('src');
      radioElement.load();
      radioElement = null;
    }
  }
  function mix(muted: boolean) {
    if (radioElement) {
      radioElement.muted = muted;
      radioElement.volume = 0.53 * volume;
    }
    studio?.volume(muted ? 0 : volume);
  }
  function setRadioStation(id: RadioStationId) {
    if (disposed) return;
    const station = getRadioStation(id);
    if (station.id === selected && state === 'playing') return;
    disconnect();
    selected = station.id;
    if (selected === 'off') {
      publish('off');
      return;
    }
    const ticket = request;
    function report(next: RadioPlaybackState) {
      if (ticket !== request || disposed) return;
      if (next !== 'connecting') {
        window.clearTimeout(waitTimer);
        waitTimer = undefined;
      }
      if (next !== state) publish(next);
    }
    publish('connecting');
    if (station.program) {
      studio ??= openStudio();
      if (!studio) {
        report('error');
        return;
      }
      mix(getMuted());
      void studio.start(station.program).then(
        () => report('playing'),
        () => report('error'),
      );
    } else if (station.streamUrl && typeof Audio !== 'undefined') {
      const el = new Audio();
      radioElement = el;
      mix(getMuted());
      const unavailable = () => {
        if (ticket !== request || disposed) return;
        disconnect();
        publish('error');
      };
      const waiting = () => {
        if (ticket !== request || disposed || state === 'error') return;
        if (state === 'connecting' && waitTimer !== undefined) return;
        report('connecting');
        waitTimer = window.setTimeout(unavailable, 14000);
      };
      el.addEventListener('playing', () => report('playing'));
      el.addEventListener('error', unavailable);
      el.addEventListener('ended', unavailable);
      el.addEventListener('waiting', waiting);
      el.addEventListener('stalled', () => {
        if (el.readyState < 3) waiting();
      });
      waiting();
      el.src = station.streamUrl;
      void el.play().then(() => report('playing'), unavailable);
    } else report('error');
  }

  return {
    setRadioStation,
    setRadioVolume(value) {
      if (disposed) return;
      if (Number.isFinite(value)) volume = Math.max(0, Math.min(value, 1));
      mix(getMuted());
      onStateChange();
    },
    getRadioState() {
      return { stationId: selected, volume, state };
    },
    syncMuteAndPlayback: mix,
    dispose() {
      if (disposed) return;
      disposed = true;
      disconnect();
      studio?.dispose();
      studio = null;
      selected = 'off';
      state = 'off';
    },
  };
}
