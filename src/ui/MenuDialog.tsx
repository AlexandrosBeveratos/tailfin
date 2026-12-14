import { Dialog, DialogClose, DialogContent, DialogTitle } from '@ui-sdk/react/dialog';
import { X } from 'lucide-react';
import type { KeyboardEvent, ReactNode } from 'react';
import { useUi } from '@/i18n/LanguageProvider';
import './dialog.css';

interface DialogProps {
  title: string;
  name: string;
  children: ReactNode;
  dismiss: () => void;
  busy?: boolean;
  initialFocus?: string;
}

export function keepDialogKeys(event: KeyboardEvent<HTMLElement>) {
  event.stopPropagation();
  if (event.key === 'Escape' && (event.nativeEvent.isComposing || event.repeat)) {
    event.preventDefault();
  }
}

export function FlightDialog({
  title,
  children,
  dismiss,
  name,
  busy = false,
  initialFocus = 'content',
}: DialogProps) {
  return (
    <Dialog
      open
      dismissible={!busy}
      closeOnOutsidePress={false}
      onOpenChange={(open) => {
        if (!open && !busy) dismiss();
      }}
    >
      <DialogContent
        className={'tf-ui ' + name}
        aria-label={title}
        initialFocus={initialFocus}
        onKeyDown={keepDialogKeys}
      >
        {children}
      </DialogContent>
    </Dialog>
  );
}

export function MenuDialog({ title, name, children, ...options }: DialogProps) {
  const { t } = useUi();
  return (
    <FlightDialog {...options} name={'tf-submenu ' + name} title={title}>
      <header>
        <DialogTitle>{title}</DialogTitle>
        <DialogClose
          className="tf-close"
          disabled={options.busy ?? false}
          aria-label={t('album.cancel')}
        >
          <X size={20} />
        </DialogClose>
      </header>
      {children}
    </FlightDialog>
  );
}
