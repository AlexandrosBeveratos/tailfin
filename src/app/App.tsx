import { Component, useMemo, useState, type ReactNode } from 'react';
import { FlightContext } from '@engine/core/FlightContext';
import { ViewportControlStore } from '@engine/core/viewport-controls';
import { TelemetryStore } from '@engine/core/telemetry';
import { useUi } from '@/i18n/LanguageProvider';
import { useStageBridge } from './use-stage-bridge';

function Recovery({ unsupported = false }: { unsupported?: boolean }) {
  const { t } = useUi();
  return (
    <main className="recovery">
      <img src={import.meta.env.BASE_URL + 'tailfin.svg'} width={64} height={64} alt="Tailfin" />
      <h1>{unsupported ? t('app.unsupported') : t('app.interrupted')}</h1>
      <p>{unsupported ? t('app.requirements') : t('app.recover')}</p>
      <a href={location.href}>{t('app.reload')}</a>
    </main>
  );
}

class FlightBoundary extends Component<{ children: ReactNode }, { failed: boolean }> {
  override state = { failed: false };
  static getDerivedStateFromError() {
    return { failed: true };
  }
  override render() {
    return this.state.failed ? <Recovery /> : this.props.children;
  }
}

const query = new URLSearchParams(location.search);
const cleanCaptureMode = query.get('clean') === '1' || query.get('hud') === '0';

export function App({ children }: { children: ReactNode }) {
  const [viewportControls] = useState(() => new ViewportControlStore());
  const [telemetry] = useState(() => new TelemetryStore());
  const [hudVisible, setHudVisible] = useState(false);
  const [controlsOpen, setControlsOpen] = useState(false);
  const { isFullscreen, toggleFullscreen } = useStageBridge({
    viewportControls,
    telemetry,
    setControlsOpen,
    setHudVisible,
  });
  const runtime = useMemo(
    () => ({
      viewportControls,
      telemetry,
      chrome: {
        controlsOpen,
        hudVisible,
        cleanCaptureMode,
        isFullscreen,
        setControlsOpen,
        setHudVisible,
        toggleFullscreen,
      },
    }),
    [viewportControls, telemetry, controlsOpen, hudVisible, isFullscreen, toggleFullscreen],
  );

  if (!('gpu' in navigator)) return <Recovery unsupported />;
  return (
    <FlightContext.Provider value={runtime}>
      <FlightBoundary>{children}</FlightBoundary>
    </FlightContext.Provider>
  );
}
