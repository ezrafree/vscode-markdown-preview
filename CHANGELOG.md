<!-- markdownlint-disable no-inline-html -->

# Change Log

All notable changes to the "markdown-preview" extension will be documented in this file.

## [Unreleased]

- Add a status bar button that switches wide tables between the text width and the full width of the preview
- Add a `markdown-preview.defaultTableWidth` setting for the width tables start with in each window
- Update development dependencies (eslint, globals, markdown-it, typescript, @types/node, @types/vscode)

## [1.2.1]

- Fix task list checkboxes sitting too high in the markdown preview

## [1.2.0]

- Render task list checkboxes (`- [ ]` and `- [x]`) in the markdown preview
- Clicking a checkbox in the preview updates the markdown file in the editor (the file is not saved)
- Other extensions that render markdown checkboxes now clash with this one, so disable them
- Hide VS Code's built-in code block copy button, which duplicated this extension's
- Run unit tests against markdown-it and a mocked `vscode` module
- Raise the minimum supported VS Code version to 1.137
- Update development dependencies (eslint, mocha, globals, typescript, @types/node, @types/vscode)

## [1.1.2]

- Bump js-yaml to address a security advisory
- Raise the minimum supported VS Code version to 1.125
- Update development dependencies (eslint, mocha, globals, @types/node, @types/vscode)
- Update project README

## [1.1.1]

- Update project README

## [1.1.0]

- Convert project to ES modules (ESM)
- Replace `vscode-test` integration test runner with plain Mocha
- Fix ESLint scanning `.vscode-test/` directory
- Remove unused commented-out CSS rule for code element color

## [1.0.3]

- Add .vscode directory with launch.json for testing the extension locally

## [1.0.2]

- Rename `style.css` to `styles.css`
- Add a CLAUDE.md file

## [1.0.1]

- Increase the z-index of the copy button on fenced code blocks

## [1.0.0]

- Remove the new line at the of copied code blocks
- Bugfixes and package patches

## [0.2.1]

- Update README to include screenshot

## [0.2]

- Implement copy buttons on fenced code blocks

## [0.1.5]

- Set Highlight-js comments to normal font style

## [0.1.4]

- Adjust color value of table borders

## [0.1.3]

- Adjust color value of code elements

## [0.1.2]

- Set fallback colors
- Honor user's theme colors
- Maintain styling and positioning when zooming in/out

## [0.1.1]

- Use theme CSS variables

## [0.1.0]

- Use theme CSS variables

## [0.0.10]

- Restyle the `kbd` element

## [0.0.9]

- Fix bottom border on `kbd` elements

## [0.0.8]

- Add bugfix to `kbd` styles

## [0.0.7]

- Add bugfix to `kbd` styles

## 0.0.6

- Styled the <kbd>kbd</kbd> elements

## 0.0.5

- Increase max-width to 838px

## 0.0.4

- Specify less space above the markdown checkboxes

## 0.0.3

- Update README document

## 0.0.2

- Style checkboxes in markdown preview

## 0.0.1

- Initial release
