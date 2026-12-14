import { Button } from '@ui-sdk/react/button';
import {
  Dialog,
  DialogClose,
  DialogContent,
  DialogTitle,
  DialogTrigger,
} from '@ui-sdk/react/dialog';
import { Check, ChevronDown, Globe2, LoaderCircle, X } from 'lucide-react';
import { useState, type KeyboardEvent } from 'react';
import { useLanguage, useUi } from '@/i18n/LanguageProvider';
import { LANGUAGE_NAMES, LOCALES, type LanguageChoice } from '@/i18n/language';
import { keepDialogKeys } from './MenuDialog';
import './language.css';

function moveFocus(event: KeyboardEvent<HTMLFieldSetElement>) {
  const group = event.currentTarget;
  const buttons = Array.from(group.querySelectorAll('button'));
  const index = buttons.findIndex((button) => button === event.target);
  if (index < 0 || event.altKey || event.ctrlKey || event.metaKey) return;
  const cols = getComputedStyle(group).gridTemplateColumns.split(' ').length;
  const keys: Record<string, number> = {
    ArrowUp: index - cols,
    ArrowDown: index + cols,
    ArrowLeft: index - 1,
    ArrowRight: index + 1,
    Home: 0,
    End: buttons.length - 1,
  };
  const next = keys[event.key];
  if (next === undefined) return;
  event.preventDefault();
  buttons[next]?.focus();
}

export function LanguagePicker() {
  const { t } = useUi();
  const { locale, choice, system, select, cancel, pending, problem } = useLanguage();
  const [open, setOpen] = useState(false);
  const [cursor, setCursor] = useState(choice);
  const pick = async (language: LanguageChoice) => {
    if (await select(language)) setOpen(false);
  };
  const status = (value: LanguageChoice) =>
    pending === value ? (
      <LoaderCircle className="tf-language-pending" size={16} />
    ) : choice === value ? (
      <Check size={17} />
    ) : null;
  return (
    <Dialog
      open={open}
      onOpenChange={(visible) => {
        if (visible) setCursor(choice);
        else cancel();
        setOpen(visible);
      }}
    >
      <DialogTrigger
        className="tf-language-trigger"
        title={t('language.label')}
        aria-label={t('language.label') + ' · ' + LANGUAGE_NAMES[locale]}
      >
        <Globe2 size={17} />
        <span lang={locale}>{LANGUAGE_NAMES[locale]}</span>
        <ChevronDown size={14} />
      </DialogTrigger>
      <DialogContent
        className="tf-ui tf-submenu tf-language"
        initialFocus="[data-language][aria-pressed=true]"
        keepMounted
        onKeyDown={keepDialogKeys}
      >
        <header>
          <DialogTitle>{t('language.title')}</DialogTitle>
          <DialogClose className="tf-close" aria-label={t('language.close')}>
            <X size={20} />
          </DialogClose>
        </header>
        <fieldset
          className="tf-language-grid"
          aria-label={t('language.label')}
          aria-busy={pending !== null}
          onKeyDown={moveFocus}
        >
          <Button
            className="tf-language-auto"
            data-language="auto"
            tabIndex={cursor === 'auto' ? 0 : -1}
            onFocus={() => setCursor('auto')}
            aria-pressed={choice === 'auto'}
            onClick={() => pick('auto')}
          >
            <span>
              {t('language.system')}
              <small lang={system}>{LANGUAGE_NAMES[system]}</small>
            </span>
            {status('auto')}
          </Button>
          {LOCALES.map((code) => (
            <Button
              key={code}
              tabIndex={cursor === code ? 0 : -1}
              onFocus={() => setCursor(code)}
              lang={code}
              data-language={code}
              aria-pressed={choice === code}
              onClick={() => pick(code)}
            >
              {LANGUAGE_NAMES[code]}
              {status(code)}
            </Button>
          ))}
        </fieldset>
        {problem && <p role="alert">{t(`language.${problem}`)}</p>}
      </DialogContent>
    </Dialog>
  );
}
