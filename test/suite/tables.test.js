import assert from 'assert';
import markdownit from 'markdown-it';
import {
  commands,
  StatusBarAlignment,
  TabInputCustom,
  TabInputText,
  TabInputWebview,
  window,
} from 'vscode';
import { activate } from '../../extension.js';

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
    assert.strictEqual(commands.executed.filter((id) => id === 'markdown.preview.refresh').length, 2);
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
