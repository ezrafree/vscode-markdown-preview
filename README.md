<!-- markdownlint-disable no-inline-html MD045 -->
# VS Code Markdown Preview

<p>
  <a href="https://marketplace.visualstudio.com/items?itemName=ezrafree.markdown-preview">
    <img src="https://vsmarketplacebadges.dev/version/ezrafree.markdown-preview.svg" alt="Version" />
  </a>
  <a href="https://marketplace.visualstudio.com/items?itemName=ezrafree.markdown-preview">
    <img src="https://vsmarketplacebadges.dev/installs/ezrafree.markdown-preview.svg" alt="Installs" />
  </a>
</p>

This VS Code extension adjusts the styles of the markdown preview.

![Copy button demo](images/code-block-copy.png)

## Features

- Adds copy buttons to fenced code blocks.
- Adds margin and padding to blockquotes.
- Adds borders to tables.
- Adds a status bar button that switches wide tables between the text width and the full width of the preview.
- Sets a max-width for easier reading.
- Renders task list checkboxes (`- [ ]` and `- [x]`). Clicking one updates the markdown file in the editor (the file is not saved).

## Settings

- `markdown-preview.defaultTableWidth`: The width tables start with in each window, either `text` (default) or `full`. The status bar button switches the width until the window closes or reloads, and does not change this setting.

## Checkboxes

The first time you click a checkbox, VS Code asks whether to allow this extension to open a URI. Check "Do not ask me again for this extension" to skip the prompt from then on.

Other extensions that render markdown checkboxes will clash with this one, so disable them to use these checkboxes.

## Install Instructions

This extension can be installed through the VS Code Marketplace:

https://marketplace.visualstudio.com/items?itemName=ezrafree.markdown-preview

## My Other Extensions

You can check out my other extensions on the Visual Studio Marketplace:

https://marketplace.visualstudio.com/publishers/ezrafree

## My Other Projects

You can check out my other projects on my portfolio:

https://www.quietmindcreative.com/portfolio/
