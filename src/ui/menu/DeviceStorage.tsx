import { Button } from '@ui-sdk/react/button';
import { useEffect, useState } from 'react';
import { ArrowUpRight, Check, X } from 'lucide-react';
import { deviceStorage, type Usage } from '@/platform/storage/usage';
import { useUi } from '@/i18n/LanguageProvider';
import { MenuDialog } from '../MenuDialog';

interface Props {
  dismiss: () => void;
  manage: () => void;
  recentCleared: () => void;
}

export function DeviceStorage({ dismiss, manage, recentCleared }: Props) {
  const { t, format } = useUi();
  const [settings, setSettings] = useState(deviceStorage.settings);
  const [tiles, setTiles] = useState<Usage | null>();
  const [album, setAlbum] = useState<Usage | null>();
  const [clearing, setClearing] = useState(false);
  const [confirm, setConfirm] = useState(false);
  const [notice, setNotice] = useState('');
  useEffect(() => {
    const controller = new AbortController();
    const { signal } = controller;
    void deviceStorage.tiles(signal).then((info) => {
      if (!signal.aborted) setTiles(info);
    });
    void deviceStorage.album(signal).then((info) => {
      if (!signal.aborted) setAlbum(info);
    });
    return () => controller.abort();
  }, []);
  async function clearTiles() {
    setConfirm(false);
    setNotice('');
    setClearing(true);
    const success = await deviceStorage.clearTiles();
    if (success) setTiles({ count: 0, bytes: 0 });
    setNotice(t(success ? 'cache.cleared' : 'cache.failed'));
    setClearing(false);
  }
  function clearRecent() {
    const success = deviceStorage.clearRecent();
    if (success) {
      setSettings(deviceStorage.settings());
      recentCleared();
    }
    setNotice(t(success ? 'space.removed' : 'space.failed'));
    setConfirm(false);
  }
  const rows = [
    {
      area: 'map',
      name: t('cache.title'),
      bytes: tiles === null ? null : tiles?.bytes,
      count: tiles?.count,
      action: (
        <Button
          className="tf-link"
          disabled={!tiles?.count || clearing}
          data-agent-confirm={t('cache.clear')}
          onClick={clearTiles}
        >
          {t('cache.clear')}
        </Button>
      ),
    },
    {
      area: 'photos',
      name: t('tabs.album'),
      bytes: album === null ? null : album?.bytes,
      count: album?.count,
      action: (
        <Button className="tf-link" disabled={clearing} onClick={manage}>
          {t('space.manage')}
          <ArrowUpRight size={14} />
        </Button>
      ),
    },
    {
      area: 'recent',
      name: t('space.places'),
      bytes: settings.recent,
      count: settings.visits,
      action: confirm ? (
        <div className="tf-confirm-clear">
          <Button
            className="tf-link"
            disabled={clearing}
            onClick={clearRecent}
            data-agent-confirm={t('space.recent')}
          >
            <Check size={15} />
            {t('space.confirm')}
          </Button>
          <Button
            className="tf-circle"
            aria-label={t('album.cancel')}
            onClick={() => setConfirm(false)}
          >
            <X size={14} />
          </Button>
        </div>
      ) : (
        <Button
          className="tf-link"
          disabled={clearing || (!settings.visits && !settings.recent)}
          onClick={() => setConfirm(true)}
        >
          {t('space.recent')}
        </Button>
      ),
    },
    {
      area: 'settings',
      name: t('space.settings'),
      bytes: settings.settings,
      action: <small>{t('space.saved')}</small>,
    },
  ];
  const sum = rows.reduce((total, row) => total + (row.bytes ?? 0), 0);
  const pending = rows.some((row) => row.bytes === undefined);
  const partial = rows.some((row) => row.bytes === null);
  function size(bytes: number | null | undefined) {
    if (bytes === undefined) return '…';
    if (bytes === null) return t('space.na');
    if (bytes < 1000) return format.number(bytes) + ' B';
    const exponent = bytes < 1e6 ? 1 : bytes < 1e9 ? 2 : 3;
    return format.decimal(bytes / 1000 ** exponent) + ' ' + ['B', 'kB', 'MB', 'GB'][exponent];
  }
  return (
    <MenuDialog name="tf-storage" title={t('space.title')} dismiss={dismiss} busy={clearing}>
      <div className="tf-storage-size" aria-live="polite" aria-atomic="true">
        <span>{t(partial ? 'space.partial' : 'space.total')}</span>
        <strong>
          {pending
            ? t('space.loading')
            : size(rows.every((row) => row.bytes === null) ? null : sum)}
        </strong>
      </div>
      {rows.map(({ name, area, count, action, bytes }) => (
        <div key={area} className="tf-usage" data-area={area}>
          <div>
            <h3>
              {name}
              {!!count && <small> · {format.number(count)}</small>}
            </h3>
            {action}
          </div>
          <strong>{size(bytes)}</strong>
        </div>
      ))}
      <output className="tf-space-result">{notice}</output>
      <p className="sr-only">{t('space.detail')}</p>
      <p className="tf-note">{t('cache.detail')}</p>
    </MenuDialog>
  );
}
