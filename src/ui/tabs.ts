// "Test" / "Play" switch under the page title. Follows the ARIA tabs pattern:
// arrow keys move between tabs. The choice is kept in the URL hash (#play),
// so a reload or a shared link opens the same view.
export type ViewName = 'test' | 'play';

export interface Tabs {
  el: HTMLElement;
  current(): ViewName;
}

const VIEWS: readonly { name: ViewName; label: string }[] = [
  { name: 'test', label: 'Test' },
  { name: 'play', label: 'Play' },
];

const fromHash = (): ViewName => (location.hash === '#play' ? 'play' : 'test');

export function createTabs(onChange: (view: ViewName) => void): Tabs {
  const el = document.createElement('div');
  el.className = 'tabs';
  el.setAttribute('role', 'tablist');
  el.setAttribute('aria-label', 'View');

  let view: ViewName = fromHash();
  const buttons = VIEWS.map(({ name, label }) => {
    const b = document.createElement('button');
    b.type = 'button';
    b.className = 'tab';
    b.setAttribute('role', 'tab');
    b.dataset.view = name;
    b.textContent = label;
    b.addEventListener('click', () => select(name));
    el.append(b);
    return b;
  });

  const paint = (): void => {
    for (const b of buttons) {
      const on = b.dataset.view === view;
      b.setAttribute('aria-selected', String(on));
      b.tabIndex = on ? 0 : -1; // only the active tab is in the Tab order
    }
  };

  function select(next: ViewName, focus = false): void {
    if (next !== view) {
      view = next;
      history.replaceState(null, '', next === 'play' ? '#play' : location.pathname + location.search);
      paint();
      onChange(view);
    }
    if (focus) buttons.find((b) => b.dataset.view === next)?.focus();
  }

  el.addEventListener('keydown', (e) => {
    if (e.key !== 'ArrowLeft' && e.key !== 'ArrowRight') return;
    e.preventDefault();
    const i = VIEWS.findIndex((v) => v.name === view);
    const n = VIEWS.length;
    const next = VIEWS[(i + (e.key === 'ArrowRight' ? 1 : n - 1)) % n]!;
    select(next.name, true);
  });

  paint();
  return { el, current: () => view };
}
