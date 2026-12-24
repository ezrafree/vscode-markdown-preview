import assert from 'assert';
import { readFileSync } from 'node:fs';
import markdownit from 'markdown-it';
import {
  commands,
  StatusBarAlignment,
  TabInputCustom,
  TabInputText,
  TabInputWebview,
  window,
  workspace,
} from 'vscode';
import { activate } from '../../extension.js';

const DEFAULT_WIDTH_SETTING = 'markdown-preview.defaultTableWidth';
const source = '| a | b |\n| - | - |\n| 1 | 2 |\n\n<table><tr><td>raw</td></tr></table>\n\n- [ ] task\n\n```js\ncode\n```';
const documentUri = { toString: () => 'file:///notes/tables.md' };
const textTab = { input: new TabInputText(documentUri) };
const previewTab = { input: new TabInputWebview('mainThreadWebview-markdown.preview') };
const previewEditorTab = { input: new TabInputCustom(documentUri, 'vscode.markdown.preview.editor') };

function start() {
  const context = { subscriptions: [], extension: { id: 'ezrafree.markdown-preview' } };
  const { extendMarkdownIt } = activate(context);
  const md = extendMarkdownIt(markdownit({ html: true }));
  const tokens = md.parse(source, {});
  return {
    context,
    button: window.statusBarItems.at(-1),
    // VS Code can render cached tokens again, so only render-time state may change the output.
    render: () => md.renderer.render(tokens, md.options, { currentDocument: documentUri }),
  };
}

function showTabs(...activeTabs) {
  window.tabGroups.all = activeTabs.map((activeTab) => ({ activeTab, tabs: [activeTab] }));
}

function click(button) {
  return commands.executeCommand(button.command);
}

function resetWindow() {
  window.tabGroups.all = [];
  window.statusBarItems = [];
  commands.registered.clear();
  commands.executed = [];
  workspace.settings = {};
  workspace.onDidChangeConfiguration.reset();
}

function changeSetting(id, value) {
  workspace.settings[id] = value;
  workspace.onDidChangeConfiguration.fire({ affectsConfiguration: (section) => section === id });
}

function countRefreshes() {
  return commands.executed.filter((id) => id === 'markdown.preview.refresh').length;
}

suite('table width button', () => {
  setup(resetWindow);

  test('starts at text width on the right side of the status bar', () => {
    const { button } = start();
    assert.strictEqual(window.statusBarItems.length, 1);
    assert.strictEqual(button.alignment, StatusBarAlignment.Right);
    assert.strictEqual(button.text, 'Tables: Text width');
    assert.match(button.tooltip, /full width/i);
  });

  test('is hidden when no preview is showing', () => {
    showTabs(textTab, undefined);
    assert.strictEqual(start().button.visible, false);
  });

  test('is visible when a preview is already showing beside a text editor', () => {
    showTabs(textTab, previewTab);
    assert.strictEqual(start().button.visible, true);
  });

  test('is visible for a document opened with the preview editor', () => {
    showTabs(previewEditorTab);
    assert.strictEqual(start().button.visible, true);
  });

  test('ignores other webviews and custom editors', () => {
    showTabs(
      { input: new TabInputWebview('mainThreadWebview-simpleBrowser.view') },
      { input: new TabInputCustom(documentUri, 'vscode.markdown.editor') },
    );
    assert.strictEqual(start().button.visible, false);
  });

  test('follows previews as tabs change', () => {
    showTabs(textTab);
    const { button } = start();

    showTabs(textTab, previewTab);
    window.tabGroups.onDidChangeTabs.fire();
    assert.strictEqual(button.visible, true);

    window.tabGroups.all = [{ activeTab: textTab, tabs: [textTab, previewTab] }];
    window.tabGroups.onDidChangeTabs.fire();
    assert.strictEqual(button.visible, false);
  });

  test('follows previews as editor groups open and close', () => {
    showTabs(textTab, previewTab);
    const { button } = start();

    showTabs(textTab);
    window.tabGroups.onDidChangeTabGroups.fire();
    assert.strictEqual(button.visible, false);

    showTabs(textTab, previewEditorTab);
    window.tabGroups.onDidChangeTabGroups.fire();
    assert.strictEqual(button.visible, true);
  });

  test('releases its resources with the extension', () => {
    showTabs(previewTab);
    const { button, context } = start();
    for (const resource of context.subscriptions) resource.dispose();
    assert.strictEqual(button.visible, false);
    assert.strictEqual(commands.registered.size, 0);

    window.tabGroups.onDidChangeTabs.fire();
    window.tabGroups.onDidChangeTabGroups.fire();
    assert.strictEqual(button.visible, false);
  });
});

suite('table width toggling', () => {
  setup(resetWindow);

  test('renders without a full-width marker at text width', () => {
    assert.ok(!start().render().includes('full-width-tables'));
  });

  test('first click switches to full width and refreshes previews', async () => {
    const { button, render } = start();
    const textWidthHtml = render();

    const outputAtRefresh = [];
    commands.registerCommand('markdown.preview.refresh', () => outputAtRefresh.push(render()));
    await click(button);

    assert.strictEqual(button.text, 'Tables: Full width');
    assert.match(button.tooltip, /text width/i);
    const marker = '<div class="full-width-tables" hidden></div>';
    assert.deepStrictEqual(outputAtRefresh, [textWidthHtml + marker]);
  });

  test('second click restores the original output', async () => {
    const { button, render } = start();
    const { text, tooltip } = button;
    const textWidthHtml = render();

    await click(button);
    await click(button);

    assert.strictEqual(render(), textWidthHtml);
    assert.strictEqual(button.text, text);
    assert.strictEqual(button.tooltip, tooltip);
    assert.strictEqual(countRefreshes(), 2);
  });

  test('keeps the state for later renders', async () => {
    const { button, render } = start();
    await click(button);
    assert.strictEqual(render(), render());
    assert.ok(render().includes('full-width-tables'));
    assert.strictEqual(button.text, 'Tables: Full width');
  });

  test('a fresh activation starts at text width', async () => {
    const first = start();
    await click(first.button);
    for (const resource of first.context.subscriptions) resource.dispose();

    const second = start();
    assert.strictEqual(second.button.text, 'Tables: Text width');
    assert.ok(!second.render().includes('full-width-tables'));
  });
});

suite('default table width setting', () => {
  setup(resetWindow);

  test('is contributed with text width as the default', () => {
    const manifest = JSON.parse(readFileSync(new URL('../../package.json', import.meta.url), 'utf8'));
    const setting = manifest.contributes.configuration.properties[DEFAULT_WIDTH_SETTING];
    assert.deepStrictEqual(setting.enum, ['text', 'full']);
    assert.strictEqual(setting.default, 'text');
  });

  test('"full" starts at full width', () => {
    workspace.settings[DEFAULT_WIDTH_SETTING] = 'full';
    const { button, render } = start();
    assert.strictEqual(button.text, 'Tables: Full width');
    assert.ok(render().includes('full-width-tables'));
  });

  test('the button overrides the default without changing the setting', async () => {
    workspace.settings[DEFAULT_WIDTH_SETTING] = 'full';
    const { button, render } = start();
    await click(button);
    assert.strictEqual(button.text, 'Tables: Text width');
    assert.ok(!render().includes('full-width-tables'));
    assert.strictEqual(workspace.settings[DEFAULT_WIDTH_SETTING], 'full');
  });

  test('changing the setting updates the button and refreshes previews', () => {
    const { button, render } = start();
    changeSetting(DEFAULT_WIDTH_SETTING, 'full');
    assert.strictEqual(button.text, 'Tables: Full width');
    assert.ok(render().includes('full-width-tables'));
    assert.strictEqual(countRefreshes(), 1);
  });

  test('changing the setting replaces the width chosen with the button', async () => {
    workspace.settings[DEFAULT_WIDTH_SETTING] = 'full';
    const { button } = start();
    await click(button);
    await click(button);
    changeSetting(DEFAULT_WIDTH_SETTING, 'text');
    assert.strictEqual(button.text, 'Tables: Text width');
  });

  test('changing another setting keeps the width chosen with the button', async () => {
    const { button } = start();
    await click(button);
    changeSetting('editor.fontSize', 14);
    assert.strictEqual(button.text, 'Tables: Full width');
    assert.strictEqual(countRefreshes(), 1);
  });

  test('stops following the setting when the extension is released', () => {
    const { button, context } = start();
    for (const resource of context.subscriptions) resource.dispose();
    changeSetting(DEFAULT_WIDTH_SETTING, 'full');
    assert.strictEqual(button.text, 'Tables: Text width');
  });
});
