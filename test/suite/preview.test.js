import assert from 'assert';
import { readFileSync } from 'node:fs';
import vm from 'node:vm';

const script = readFileSync(new URL('../../preview.js', import.meta.url), 'utf8');
const TEXT_WIDTH_HEIGHTS = [500, 100, 100, 100, 100, 100];
const FULL_WIDTH_HEIGHTS = [300, 100, 100, 100, 100, 100];

class IdleObserver {
  observe() {}
}

function createRootElement(width = 1280) {
  const properties = {};
  return {
    dataset: {},
    properties,
    style: { setProperty: (name, value) => (properties[name] = value) },
    getBoundingClientRect: () => ({ width }),
  };
}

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
      documentElement: createRootElement(),
      body: { clientHeight: pageHeight },
      addEventListener() {},
      getElementById: () => ({ dataset: { settings: JSON.stringify({ source }) } }),
      querySelector: () => (fullWidth ? {} : null),
      querySelectorAll: (selector) => (selector.includes('table:not') ? [] : blocks),
    },
    getComputedStyle: () => ({ direction: 'ltr', paddingLeft: '0px', paddingRight: '0px' }),
    ResizeObserver: IdleObserver,
    MutationObserver: IdleObserver,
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
    showDocument(newSource) {
      dispatch('message', { data: { type: 'updateContent', source: newSource } });
      dispatch('vscode.markdown.updateContent');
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

  test('a refresh keeps the position in a document that replaced the first one', () => {
    const sessionStorage = createSessionStorage();
    const preview = openPreview({ sessionStorage, source: 'file:///a.md' });
    preview.showDocument('file:///b.md');
    preview.scrollByUser(750);

    const refreshed = openPreview({ sessionStorage, source: 'file:///b.md', fullWidth: true, scrollY: 750 });
    assert.strictEqual(refreshed.page.scrollY, 550);
  });

  test('a replacement document does not take the position of the previous one', () => {
    const sessionStorage = createSessionStorage();
    openPreview({ sessionStorage, source: 'file:///a.md' }).scrollByUser(750);

    const refreshed = openPreview({ sessionStorage, source: 'file:///a.md', fullWidth: true, scrollY: 750 });
    refreshed.page.scrollTo(0, 0);
    refreshed.showDocument('file:///b.md');
    assert.strictEqual(refreshed.page.scrollY, 0);
  });
});

suite('full-width table layout', () => {
  function openStyledPreview({ bodyDirection = 'ltr', contentDirection = bodyDirection, fullWidth = true }) {
    const listeners = new Map();
    const root = createRootElement();
    const body = { direction: bodyDirection };
    const content = { direction: contentDirection };
    const page = {
      sessionStorage: createSessionStorage(),
      location: { search: '' },
      document: {
        documentElement: root,
        body,
        addEventListener() {},
        getElementById: () => null,
        querySelector: (selector) => {
          if (selector === '.markdown-body') return content;
          return fullWidth ? {} : null;
        },
        querySelectorAll: () => [],
      },
      getComputedStyle: ({ direction }) => ({ direction, paddingLeft: '26px', paddingRight: '26px' }),
      MutationObserver: IdleObserver,
      ResizeObserver: IdleObserver,
      URLSearchParams,
      addEventListener: (type, listener) => listeners.set(type, [...(listeners.get(type) ?? []), listener]),
    };
    page.window = page;
    vm.runInNewContext(script, page);

    return {
      root,
      body,
      content,
      updateContent: () => listeners.get('vscode.markdown.updateContent').forEach((listener) => listener()),
    };
  }

  test('directions set with CSS are exposed to the stylesheet', () => {
    const page = openStyledPreview({ bodyDirection: 'rtl' });
    assert.deepStrictEqual(page.root.dataset, { pageDirection: 'rtl', contentDirection: 'rtl' });

    const content = openStyledPreview({ contentDirection: 'rtl' });
    assert.deepStrictEqual(content.root.dataset, { pageDirection: 'ltr', contentDirection: 'rtl' });
  });

  test('a content update picks up a changed direction', () => {
    const preview = openStyledPreview({});
    preview.body.direction = 'rtl';
    preview.content.direction = 'rtl';
    preview.updateContent();
    assert.deepStrictEqual(preview.root.dataset, { pageDirection: 'rtl', contentDirection: 'rtl' });
  });

  test('the pane width excludes the page padding', () => {
    assert.strictEqual(openStyledPreview({}).root.properties['--pane-width'], '1228px');
  });

  test('text-width previews are left alone', () => {
    const { root } = openStyledPreview({ bodyDirection: 'rtl', fullWidth: false });
    assert.deepStrictEqual(root.dataset, {});
    assert.deepStrictEqual(root.properties, {});
  });
});
