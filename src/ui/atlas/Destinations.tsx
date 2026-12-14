import { Button } from '@ui-sdk/react/button';
import { Input } from '@ui-sdk/react/input';
import {
  ArrowRight,
  Bookmark,
  ScanEye,
  PlaneTakeoff,
  Check,
  ChevronRight,
  Compass,
  Search,
  Shuffle,
  SlidersHorizontal,
  X,
} from 'lucide-react';
import { useEffect, useMemo, useRef, useState } from 'react';
import {
  findLandmarkById,
  formatLatLon,
  isSharedInput,
  GLOBAL_LANDMARKS,
  landmarkToLocationResult,
  parseCoordinates,
  searchGlobalPlaces,
  type GlobalLocationResult,
} from '@/navigation';
import { useUi } from '@/i18n/LanguageProvider';
import {
  continentOf,
  CONTINENTS,
  OCEANS,
  type Continent,
  type Ocean,
} from '@/navigation/world-tours.catalog';
import { hasFlightImage, previewRank } from '@/navigation/flight-previews';
import { CopyFlyby } from './CopyFlyby';
import { DestinationImage } from './DestinationImage';
import { preferences, rememberDestination } from '@/platform/storage/preferences';

const all = GLOBAL_LANDMARKS.map(landmarkToLocationResult);
const ordered = all.toSorted((a, b) => previewRank(a.id) - previewRank(b.id));
const landscapes = Array.from(new Set(GLOBAL_LANDMARKS.map((p) => p.category))).toSorted();
const continents = Object.keys(CONTINENTS) as Continent[];
type Group = Continent | Ocean | NonNullable<GlobalLocationResult['category']> | '';
type Source = 'all' | 'saved' | 'recent';

function inGroup(place: GlobalLocationResult, group: string) {
  if (!group) return true;
  return (
    place.category === group ||
    continentOf(place) === group ||
    findLandmarkById(place.id)?.ocean === group
  );
}

function Filters({ group, select }: { group: Group; select: (value: Group) => void }) {
  const { t } = useUi();
  return (
    <div className="tf-filters">
      {(
        [
          ['continents', continents],
          ['oceans', OCEANS],
          ['landscape', landscapes],
        ] as const
      ).map(([title, filters]) => (
        <div key={title}>
          <h3>{t(`atlas.${title}`)}</h3>
          <div className="tf-chips">
            {filters.map((tag) => (
              <Button
                key={tag}
                aria-pressed={group === tag}
                onClick={() => select(group === tag ? '' : tag)}
              >
                {t(`filters.${tag}`)}
              </Button>
            ))}
          </div>
        </div>
      ))}
      <Button className="tf-link" onClick={() => select('')}>
        {t('atlas.destinations')} <ChevronRight size={14} />
      </Button>
    </div>
  );
}

function DestinationHero({
  place,
  saved,
  toggle,
  fly,
}: {
  place: GlobalLocationResult;
  saved: boolean;
  toggle: () => void;
  fly: (lens?: 6 | 7) => void;
}) {
  const { t, format } = useUi();
  const title = format.place(place.id, place.name);
  return (
    <section className="tf-destination-hero">
      <DestinationImage place={place} hero />
      <div className="tf-fade" />
      <div className="tf-hero-tools">
        <span className="tf-shot-type">
          {hasFlightImage(place.id) ? t('atlas.preview') : t('atlas.satellite')}
        </span>
        <Button
          className="tf-circle tf-survey"
          title={t('atlas.frame') + ' (6)'}
          aria-label={t('atlas.frame')}
          onClick={() => fly(6)}
        >
          <ScanEye size={19} />
        </Button>
        <Button
          className="tf-circle"
          title={t('camera.formation') + ' (7)'}
          aria-label={t('atlas.follow')}
          onClick={() => fly(7)}
        >
          <PlaneTakeoff size={19} />
        </Button>
        <CopyFlyby key={place.id} place={place} />
        <Button
          className="tf-circle"
          aria-label={saved ? t('atlas.remove') : t('atlas.bookmark')}
          aria-pressed={saved}
          onClick={toggle}
        >
          <Bookmark size={19} fill={saved ? 'currentColor' : 'none'} />
        </Button>
      </div>
      <div className="tf-hero-info">
        <div className="tf-eyebrow">
          {format.region(place.region)}
          {place.category && ' · ' + t(`filters.${place.category}`)}
        </div>
        <h2 title={title} className={title.length > 16 ? 'tf-long-title' : undefined}>
          {title}
        </h2>
        <div className="tf-coordinates">
          <span>{formatLatLon(place.lat, place.lon, place.source === 'landmark' ? 3 : 5)}</span>
          <i />
          <span>{format.number(place.recommendedAltM)} m</span>
        </div>
        <Button className="tf-primary" onClick={() => fly()}>
          {t('atlas.fly')} <ArrowRight size={19} />
        </Button>
      </div>
    </section>
  );
}

export function Destinations({
  activeId,
  recent,
  onImport,
  onFly,
}: {
  activeId: string | null;
  recent: GlobalLocationResult[];
  onImport: (value: string) => void;
  onFly: (place: GlobalLocationResult, lens?: 6 | 7) => void;
}) {
  const { t, format } = useUi();
  const composing = useRef(false);
  const [query, setQuery] = useState('');
  const [group, setGroup] = useState<Group>('');
  const [source, setSource] = useState<Source>('all');
  const [showFilters, setShowFilters] = useState(false);
  const [chosen, choose] = useState(activeId);
  const [saved, setSaved] = useState(preferences.saved.read);
  const [remote, setRemote] = useState<GlobalLocationResult[] | null>(null);
  const [searching, setSearching] = useState(false);
  const [take, setTake] = useState(24);
  const grid = useRef<HTMLDivElement>(null);
  const pending = useRef<AbortController | null>(null);
  const term = query.trim();
  const matches = useMemo(() => {
    if (remote) return remote;
    if (source === 'recent') return recent;
    if (source === 'saved') return saved;
    if (parseCoordinates(term)) return [];
    const subset = term ? format.search(term, all.length).map(landmarkToLocationResult) : ordered;
    return subset.filter((p) => inGroup(p, group));
  }, [term, group, saved, recent, source, remote, format]);
  const selected = matches.find((p) => p.id === chosen) ?? matches[0];
  const starred = saved.some((site) => site.id === selected?.id);
  const shared = isSharedInput(term);
  const isCoord = !!term && !!parseCoordinates(term);
  const closeRemote = () => {
    pending.current?.abort();
    pending.current = null;
    setRemote(null);
    setSearching(false);
    setShowFilters(false);
    setTake(24);
    grid.current?.scrollTo(0, 0);
  };
  const filter = (value: Group) => {
    closeRemote();
    setGroup(value);
    setSource('all');
    choose(null);
  };
  const collection = (src: Source) => {
    closeRemote();
    setSource(src);
    setGroup('');
    setQuery('');
    choose(null);
  };
  const update = (value: string) => {
    closeRemote();
    setQuery(value);
    setSource('all');
    choose(null);
  };
  const search = async () => {
    if (!term || searching || composing.current) return;
    if (shared) {
      onImport(term);
      return;
    }
    closeRemote();
    setSearching(true);
    setSource('all');
    setGroup('');
    const request = new AbortController();
    pending.current = request;
    try {
      const locations = await searchGlobalPlaces(term, request.signal, format.search);
      if (!request.signal.aborted) {
        setRemote(locations);
        choose(locations[0]?.id ?? null);
      }
    } catch {
      if (!request.signal.aborted) setRemote([]);
    } finally {
      if (!request.signal.aborted) setSearching(false);
    }
  };
  useEffect(() => () => pending.current?.abort(), []);
  const shuffle = () => {
    const pool = matches.length > 1 ? matches : ordered;
    const pick = pool[Math.floor(Math.random() * pool.length)]!;
    const next = pick.id === selected?.id ? pool[(pool.indexOf(pick) + 1) % pool.length]! : pick;
    if (matches.length <= 1) collection('all');
    choose(next.id);
  };
  return (
    <div className="tf-atlas">
      {selected ? (
        <DestinationHero
          place={selected}
          saved={starred}
          toggle={() => {
            const next = starred ? saved.filter((p) => p.id !== selected.id) : [selected, ...saved];
            setSaved(next);
            preferences.saved.write(next);
          }}
          fly={(lens) => {
            rememberDestination(selected);
            onFly(selected, lens);
          }}
        />
      ) : (
        <div className="tf-empty">
          <Compass size={39} />
          <h2>
            {searching
              ? t('atlas.locating')
              : shared
                ? t('flyby.title')
                : isCoord
                  ? t('atlas.coordinates')
                  : source === 'saved'
                    ? t('atlas.emptySaved')
                    : source === 'recent'
                      ? t('atlas.emptyRecent')
                      : t('atlas.none')}
          </h2>
          {term && !searching ? (
            <Button className="tf-primary" onClick={search}>
              {shared
                ? t('flyby.load')
                : isCoord
                  ? t('atlas.previewCoordinates')
                  : t('atlas.online')}{' '}
              <ArrowRight size={17} />
            </Button>
          ) : (
            !searching && (
              <Button className="tf-link" onClick={() => collection('all')}>
                {t('atlas.explore')} <ArrowRight size={15} />
              </Button>
            )
          )}
        </div>
      )}
      <section className="tf-library">
        <search className="tf-find">
          <form
            onSubmit={(e) => {
              e.preventDefault();
              void search();
            }}
          >
            <Search size={18} />
            <Input
              type="search"
              onPaste={(e) => {
                const text = e.clipboardData.getData('text/plain');
                if (isSharedInput(text)) {
                  e.preventDefault();
                  closeRemote();
                  onImport(text.trim());
                }
              }}
              onCompositionStart={() => {
                composing.current = true;
              }}
              onCompositionEnd={() => {
                composing.current = false;
              }}
              placeholder={t('atlas.placeholder')}
              value={query}
              onValueChange={update}
              aria-label={t('atlas.find')}
              aria-description={t('atlas.placeholder')}
            />
            <span className="tf-hint" aria-hidden="true">
              {t('atlas.short')}
            </span>
            <Button
              type="submit"
              aria-label={t('atlas.submit')}
              className="tf-submit"
              disabled={!term || searching}
            >
              <ArrowRight size={16} />
            </Button>
            {term && (
              <Button
                type="button"
                className="tf-plain"
                aria-label={t('atlas.clear')}
                onClick={() => update('')}
              >
                <X size={17} />
              </Button>
            )}
          </form>
          <Button
            className="tf-square"
            aria-label={t('atlas.filter')}
            title={t('atlas.filter')}
            aria-expanded={showFilters}
            onClick={() => setShowFilters((v) => !v)}
          >
            <SlidersHorizontal size={18} />
          </Button>
          <Button
            className="tf-square"
            aria-label={t('atlas.shuffle')}
            title={t('atlas.shuffle')}
            onClick={shuffle}
          >
            <Shuffle size={18} />
          </Button>
        </search>
        <div className="tf-collections">
          <Button aria-pressed={source === 'all'} onClick={() => collection('all')}>
            {t('atlas.all')}
          </Button>
          <Button aria-pressed={source === 'saved'} onClick={() => collection('saved')}>
            {t('atlas.saved')}
          </Button>
          <Button aria-pressed={source === 'recent'} onClick={() => collection('recent')}>
            {t('atlas.recent')}
          </Button>
          {group && (
            <Button className="tf-clear-filter" onClick={() => filter('')}>
              {t(`filters.${group}`)}
              <X size={13} />
            </Button>
          )}
        </div>
        {showFilters ? (
          <Filters group={group} select={filter} />
        ) : (
          <div className="tf-results" ref={grid}>
            <div className="tf-sites">
              {matches.slice(0, take).map((place) => (
                <Button
                  className="tf-tile"
                  aria-pressed={selected?.id === place.id}
                  key={place.id}
                  onClick={() => choose(place.id)}
                  title={format.place(place.id, place.name)}
                >
                  <DestinationImage place={place} />
                  <div className="tf-fade" />
                  {selected?.id === place.id ? (
                    <span className="tf-tick">
                      <Check size={13} strokeWidth={3} />
                    </span>
                  ) : (
                    saved.some((p) => p.id === place.id) && (
                      <Bookmark size={15} className="tf-pin" fill="currentColor" />
                    )
                  )}
                  <span className="tf-tile-label">
                    <small>{format.region(place.region)}</small>
                    <strong>{format.place(place.id, place.name)}</strong>
                  </span>
                </Button>
              ))}
            </div>
            {take < matches.length && (
              <Button className="tf-more" onClick={() => setTake((n) => n + 24)}>
                {t('atlas.more')}
              </Button>
            )}
            {term && !remote && !searching && matches.length > 0 && (
              <Button className="tf-more" onClick={search}>
                {t('atlas.searchFor', { term })} <Search size={16} />
              </Button>
            )}
            {remote && (
              <p className="tf-note">
                {t('atlas.results')} · {isCoord ? 'WGS84' : 'Photon · OpenStreetMap'}
              </p>
            )}
          </div>
        )}
      </section>
    </div>
  );
}
