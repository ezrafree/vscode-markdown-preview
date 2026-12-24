export const env = { uriScheme: 'vscode' };

export const StatusBarAlignment = { Left: 1, Right: 2 };

export class TabInputText {
  constructor(uri) {
    this.uri = uri;
  }
}

export class TabInputWebview {
  constructor(viewType) {
    this.viewType = viewType;
  }
}

export class TabInputCustom {
  constructor(uri, viewType) {
    this.uri = uri;
    this.viewType = viewType;
  }
}

function createEvent() {
  const listeners = new Set();
  const event = (listener) => {
    listeners.add(listener);
    return { dispose: () => listeners.delete(listener) };
  };
  event.fire = () => {
    for (const listener of [...listeners]) listener();
  };
  return event;
}

export const commands = {
  registered: new Map(),
  executed: [],
  registerCommand(id, handler) {
    commands.registered.set(id, handler);
    return { dispose: () => commands.registered.delete(id) };
  },
  async executeCommand(id, ...args) {
    commands.executed.push(id);
    return commands.registered.get(id)?.(...args);
  },
};

export const window = {
  tabGroups: {
    all: [],
    onDidChangeTabs: createEvent(),
    onDidChangeTabGroups: createEvent(),
  },
  statusBarItems: [],
  createStatusBarItem(id, alignment, priority) {
    const item = {
      id,
      alignment,
      priority,
      visible: false,
      show() {
        item.visible = true;
      },
      hide() {
        item.visible = false;
      },
      dispose() {
        item.visible = false;
      },
    };
    window.statusBarItems.push(item);
    return item;
  },
  uriHandler: undefined,
  registerUriHandler(handler) {
    window.uriHandler = handler;
    return { dispose() {} };
  },
};

export const workspace = {
  textDocuments: [],
  appliedEdits: [],
  async applyEdit(edit) {
    workspace.appliedEdits.push(edit);
    return true;
  },
};

export class Range {
  constructor(startLine, startCharacter, endLine, endCharacter) {
    this.start = { line: startLine, character: startCharacter };
    this.end = { line: endLine, character: endCharacter };
  }
}

export class WorkspaceEdit {
  constructor() {
    this.replacements = [];
  }

  replace(uri, range, newText) {
    this.replacements.push({ uri, range, newText });
  }
}
