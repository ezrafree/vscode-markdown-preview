import assert from 'assert';
import { readFileSync } from 'node:fs';
import vm from 'node:vm';

const script = readFileSync(new URL('../../preview.js', import.meta.url), 'utf8');
const TEXT_WIDTH_HEIGHTS = [500, 100, 100, 100, 100, 100];
const FULL_WIDTH_HEIGHTS = [300, 100, 100, 100, 100, 100];

function createSessionStorage() {
  const items = new Map();
  return {
    getItem: (key) => items.get(key) ?? null,
    setItem: (key, value) => items.set(key, value),
  };
}

function openPreview({ sessionStorage, source, fullWidth = false, scrollY = 0 }) {
  const listeners = new Map();
  const addEventListener = (type, listener) => listeners.set(type, [...(listeners.get(type) ?? []), listener]);
  const dispatch = (type, event = {}) => listeners.get(type)?.forEach((listener) => listener(event));

  const heights = fullWidth ? FULL_WIDTH_HEIGHTS : TEXT_WIDTH_HEIGHTS;
  const pageHeight = heights.reduce((sum, height) => sum + height);
  const blocks = heights.map((height, i) => ({
    getBoundingClientRect() {
      const top = heights.slice(0, i).reduce((sum, each) => sum + each, 0) - page.scrollY;
      return { top, bottom: top + height, height };
    },
  }));

  const page = {
    sessionStorage,
    scrollX: 0,
    scrollY,
    location: { search: '?id=preview' },
    document: {
      body: { clientHeight: pageHeight },
      addEventListener() {},
      getElementById: () => ({ dataset: { settings: JSON.stringify({ source }) } }),
      querySelector: () => (fullWidth ? {} : null),
      querySelectorAll: (selector) => (selector.includes('table:not') ? [] : blocks),
    },
    MutationObserver: class {
      observe() {}
    },
    URLSearchParams,
    addEventListener,
    setTimeout() {},
    scrollTo(x, y) {
      page.scrollX = x;
      page.scrollY = y;
    },
  };
  page.window = page;
  vm.runInNewContext(script, page);
  dispatch('load');

  return {
    page,
    scrollByUser(y) {
      dispatch('wheel');
      page.scrollTo(0, y);
      dispatch('scroll');
    },
  };
}

suite('preview scroll position', () => {
  test('a refresh right after scrolling keeps the latest position', () => {
    const sessionStorage = createSessionStorage();
    const preview = openPreview({ sessionStorage, source: 'file:///a.md' });
    preview.scrollByUser(520);
    preview.scrollByUser(750);

    const refreshed = openPreview({ sessionStorage, source: 'file:///a.md', fullWidth: true, scrollY: 750 });
    assert.strictEqual(refreshed.page.scrollY, 550);
  });
});
