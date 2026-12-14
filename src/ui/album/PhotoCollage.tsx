import { Button } from '@ui-sdk/react/button';
import { ArrowLeft, ArrowLeftRight, Download, LoaderCircle } from 'lucide-react';
import { useState } from 'react';
import { downloadPhoto, type Photo } from '@/capture/flight-album';
import { useUi } from '@/i18n/LanguageProvider';
import { Options } from '../Controls';
import { PhotoImage } from './PhotoImage';
import { exportCollage, placePhoto } from '@/capture/photo-layout';
import './collage.css';

export function PhotoCollage({ photos, back }: { photos: Photo[]; back: () => void }) {
  const { t, format } = useUi();
  const [pieces, setPieces] = useState(() => photos.slice(0, 4).toReversed());
  const [selected, select] = useState(0);
  const [busy, setBusy] = useState(false);
  const [failed, setFailed] = useState(false);
  const [size, setSize] = useState<4 | 8>(4);
  const ultra = pieces.every((photo) => photo.width >= 3840 && photo.height >= 2160);
  const resolution = ultra ? size : 4;
  async function download() {
    setBusy(true);
    setFailed(false);
    try {
      downloadPhoto(await exportCollage(pieces, resolution), Date.now());
    } catch {
      setFailed(true);
    } finally {
      setBusy(false);
    }
  }
  return (
    <div className="tf-collage">
      <div className="tf-arrange">
        <div className="tf-album-header">
          <Button className="tf-circle" aria-label={t('album.back')} disabled={busy} onClick={back}>
            <ArrowLeft size={17} />
          </Button>
          <h2>{t('collage.title')}</h2>
          <span>
            {resolution * 960} × {resolution * 540} JPEG
          </span>
        </div>
        <fieldset className="tf-contact" aria-label={t('collage.layout')}>
          {pieces.map((photo, i) => (
            <Button
              key={i}
              className="tf-tile"
              aria-pressed={i === selected}
              aria-label={
                t('collage.frame', { slot: i + 1 }) + ', ' + format.location(photo.locationLabel)
              }
              onClick={() => select(i)}
              disabled={busy}
            >
              <PhotoImage photo={photo} />
              <span>{i + 1}</span>
            </Button>
          ))}
        </fieldset>
        <div className="tf-collage-export">
          {ultra && (
            <Options
              label={t('collage.resolution')}
              value={size}
              disabled={busy}
              options={[
                { id: 4, label: '4K' },
                { id: 8, label: '8K' },
              ]}
              onChange={setSize}
            />
          )}
          <Button className="tf-primary" disabled={busy} onClick={download}>
            {busy ? <LoaderCircle size={17} /> : <Download size={17} />}
            {busy ? t('collage.preparing') : t('collage.download', { size: resolution })}
          </Button>
        </div>
        {failed && <p role="alert">{t('collage.error')}</p>}
      </div>
      <div className="tf-collage-library">
        <div>
          <h3>{t('collage.select', { slot: selected + 1 })}</h3>
          <p>
            <ArrowLeftRight size={15} /> {t('collage.swap')}
          </p>
        </div>
        <div className="tf-picks">
          {photos.map((photo) => {
            const pos = pieces.findIndex((p) => p.id === photo.id);
            return (
              <Button
                key={photo.id}
                className="tf-tile"
                aria-pressed={pos === selected}
                aria-label={
                  format.location(photo.locationLabel) +
                  ', ' +
                  format.stamp(photo.captured) +
                  (pos >= 0 ? ', ' + t('collage.frame', { slot: pos + 1 }) : '')
                }
                disabled={busy}
                onClick={() => {
                  setPieces(placePhoto(pieces, selected, photo));
                  select((selected + 1) % 4);
                  setFailed(false);
                }}
              >
                <PhotoImage photo={photo} />
                {pos >= 0 && <span>{pos + 1}</span>}
              </Button>
            );
          })}
        </div>
      </div>
    </div>
  );
}
