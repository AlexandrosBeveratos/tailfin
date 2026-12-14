import type { DisposableBag } from '@engine/core/disposable';

function isEditableEventTarget(target: EventTarget | null): boolean {
  if (!(target instanceof HTMLElement)) return false;
  const tag = target.tagName;
  return (
    tag === 'INPUT' ||
    tag === 'TEXTAREA' ||
    tag === 'SELECT' ||
    target.isContentEditable ||
    target.closest('dialog[open], [contenteditable=""], [contenteditable="true"]') !== null
  );
}

export function registerFlightShortcuts(params: {
  disposables: DisposableBag;
  cycleWeather: () => void;
  cycleTimeOfDay: () => void;
  cycleRadio: () => void;
}): void {
  const { disposables, cycleWeather, cycleTimeOfDay, cycleRadio } = params;
  disposables.listen(window, 'keydown', (event: KeyboardEvent) => {
    if (event.repeat || event.metaKey || event.ctrlKey || event.altKey) return;
    if (isEditableEventTarget(event.target)) return;
    if (event.code === 'KeyM') {
      cycleWeather();
    } else if (event.code === 'KeyT') {
      cycleTimeOfDay();
    } else if (event.code === 'KeyB') {
      cycleRadio();
    }
  });
}
