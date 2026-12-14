import { useUi } from '@/i18n/LanguageProvider';
import { Button } from '@ui-sdk/react/button';
import { Input } from '@ui-sdk/react/input';
import { Check, Link2, X } from 'lucide-react';
import { useEffect, useState } from 'react';
import type { GlobalLocationResult } from '@/navigation';
import { flybyLink } from '@/navigation/flyby-link';

export function CopyFlyby({ place }: { place: GlobalLocationResult }) {
  const { t } = useUi();
  const href = flybyLink(location.href, { kind: 'place', place });
  const [state, setState] = useState<'idle' | 'copied' | 'manual'>('idle');
  useEffect(() => {
    if (state !== 'copied') return;
    const timer = window.setTimeout(() => setState('idle'), 2100);
    return () => window.clearTimeout(timer);
  }, [state]);

  const copy = async () => {
    if (state === 'manual') {
      setState('idle');
      return;
    }
    try {
      await navigator.clipboard.writeText(href);
      setState('copied');
    } catch {
      setState('manual');
    }
  };
  const label =
    state === 'manual'
      ? t('atlas.closeLink')
      : state === 'copied'
        ? t('atlas.copied')
        : t('atlas.copy');
  const Icon = state === 'manual' ? X : state === 'copied' ? Check : Link2;
  return (
    <>
      <Button
        className="tf-circle"
        title={label}
        aria-label={label}
        data-agent-confirm={state === 'manual' ? undefined : t('atlas.copy')}
        onClick={copy}
      >
        <Icon size={19} />
      </Button>
      {state === 'manual' && (
        <Input
          className="tf-flyby-link"
          aria-label={t('atlas.link')}
          readOnly
          value={href}
          onFocus={(e) => e.currentTarget.select()}
        />
      )}
      <output className="tf-flyby-confirm">{state === 'copied' ? t('atlas.copied') : ''}</output>
    </>
  );
}
