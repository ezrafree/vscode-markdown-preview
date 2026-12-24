(function () {
  document.addEventListener("click", async (e) => {
    const button = e.target.closest(".copy-code-btn");
    if (!button) return;

    const wrapper = button.closest(".code-block-wrapper");
    const codeElement = wrapper?.querySelector("code");
    if (!codeElement) return;

    try {
      await navigator.clipboard.writeText((codeElement.textContent || "").replace(/\n$/, ""));

      button.classList.add("copied");
      setTimeout(() => button.classList.remove("copied"), 2000);
    } catch (err) {
      console.error("Failed to copy:", err);
    }
  });
})();

// Measures what styles.css needs to lay out full-width tables but cannot find out by itself.
(function () {
  const FULL_WIDTH_TABLES = ".markdown-body:has(.full-width-tables) > table:not(.frontmatter)";
  const UNCONSTRAINED_WIDTH = 100000;

  // The width inside the page padding, without the scrollbar that 100vw includes. Making the root a
  // CSS container would also give this, but then pages no longer scroll in the body's direction.
  function updatePaneWidth() {
    const root = document.documentElement;
    const { paddingLeft, paddingRight } = getComputedStyle(root);
    const paneWidth = root.getBoundingClientRect().width - parseFloat(paddingLeft) - parseFloat(paddingRight);
    root.style.setProperty("--pane-width", `${paneWidth}px`);
  }

  // CSS selectors only see dir attributes, not directions that preview styles set.
  function updateDirections() {
    const { dataset } = document.documentElement;
    dataset.pageDirection = getComputedStyle(document.body).direction;
    dataset.contentDirection = getComputedStyle(document.querySelector(".markdown-body")).direction;
  }

  function hasPercentageWidth(element) {
    return element.computedStyleMap().get("width").toString().includes("%");
  }

  function getTextColumnMaxWidth() {
    const { maxWidth, paddingLeft, paddingRight } = getComputedStyle(document.body);
    return parseFloat(maxWidth) - parseFloat(paddingLeft) - parseFloat(paddingRight);
  }

  function withTemporaryStyles(elements, measure) {
    const originalStyles = elements.map((element) => element.getAttribute("style"));
    try {
      return measure();
    } finally {
      elements.forEach((element, i) => {
        if (originalStyles[i] === null) element.removeAttribute("style");
        else element.setAttribute("style", originalStyles[i]);
      });
    }
  }

  function measureContentSize(table, percentageElements) {
    const cells = [...table.querySelectorAll("th, td")];
    const getWidth = (element) => element.getBoundingClientRect().width;
    const setTableWidth = (width) => table.style.setProperty("width", `${width}px`, "important");
    table.style.setProperty("min-width", "0", "important");
    table.style.setProperty("max-width", "none", "important");

    table.style.setProperty("width", "max-content", "important");
    const content = withTemporaryStyles(percentageElements, () => {
      for (const element of percentageElements) element.style.setProperty("width", "auto", "important");
      return { size: getWidth(table), cellWidths: cells.map(getWidth) };
    });
    if (content.size <= getTextColumnMaxWidth()) return content.size;

    // Next to a 100% column, other columns stay at their minimum however wide the table is.
    setTableWidth(UNCONSTRAINED_WIDTH);
    const neededWidths = cells.map((cell, i) => Math.min(content.cellWidths[i], getWidth(cell)));
    const fitsContent = (size) => {
      setTableWidth(size);
      return cells.every((cell, i) => getWidth(cell) >= neededWidths[i]);
    };

    if (fitsContent(content.size)) return content.size;
    let tooNarrow = content.size;
    let wideEnough = UNCONSTRAINED_WIDTH;
    while (wideEnough - tooNarrow > 0.5) {
      const size = (tooNarrow + wideEnough) / 2;
      if (fitsContent(size)) wideEnough = size;
      else tooNarrow = size;
    }
    return wideEnough;
  }

  // Percentage column widths inflate a table's max-content size, so tables that have them get the
  // size that their content needs.
  function updateContentSizes() {
    for (const table of document.querySelectorAll(FULL_WIDTH_TABLES)) {
      const percentageElements = [...table.querySelectorAll("th, td, col, colgroup")].filter(hasPercentageWidth);
      if (!percentageElements.length) continue;
      const size = withTemporaryStyles([table], () => measureContentSize(table, percentageElements));
      table.style.setProperty("--content-size", `${size}px`);
    }
  }

  function updatePageProperties() {
    if (!document.querySelector(".full-width-tables")) return;
    updatePaneWidth();
    updateDirections();
  }

  function updateLayout() {
    updatePageProperties();
    updateContentSizes();
  }

  updateLayout();
  new MutationObserver(updateLayout).observe(document.body, { childList: true });
  new ResizeObserver(updatePageProperties).observe(document.documentElement);
  window.addEventListener("resize", updatePageProperties);
  window.addEventListener("vscode.markdown.updateContent", updateLayout);
  document.addEventListener("load", updateLayout, true);
})();

// Switching the table width reloads the preview, and VS Code then restores the scroll position as
// a fraction of the page height. Tables change that height, so put the same content back at the top.
(function () {
  const BLOCKS = ".markdown-body :is(h1, h2, h3, h4, h5, h6, p, li, pre, tr, dt, dd, summary, img, hr)";
  const SETTLE_MILLISECONDS = 200;

  const settings = document.getElementById("vscode-markdown-preview-data")?.dataset.settings;
  let source = settings ? JSON.parse(settings).source : "";
  const previewKey = `markdown-preview.scroll.preview:${new URLSearchParams(location.search).get("id")}`;
  const getDocumentKey = () => `markdown-preview.scroll.document:${source}`;
  const lastInPreview = JSON.parse(sessionStorage.getItem(previewKey));
  const isReload = lastInPreview?.source === source;
  // A preview tab gets a new id each time it is shown again, so it can only be found by document.
  const previous = isReload ? lastInPreview : JSON.parse(sessionStorage.getItem(getDocumentKey()));

  let isSettling = true;
  let isRestoring = isReload;

  function isFullWidth() {
    return document.querySelector(".full-width-tables") !== null;
  }

  function findTopBlock(blocks) {
    let topBlock = -1;
    for (let i = 0; i < blocks.length; i++) {
      const { top, bottom, height } = blocks[i].getBoundingClientRect();
      if (!height || bottom <= 0) continue;
      if (top <= 0) topBlock = i;
      else return topBlock < 0 ? i : topBlock;
    }
    return topBlock;
  }

  function savePosition() {
    const blocks = document.querySelectorAll(BLOCKS);
    const block = findTopBlock(blocks);
    if (block < 0) return;

    const { top, height } = blocks[block].getBoundingClientRect();
    const position = JSON.stringify({
      source,
      fullWidth: isFullWidth(),
      block,
      gapAbove: Math.max(top, 0),
      hiddenFraction: Math.max(-top, 0) / height,
      scrollX,
      pageFraction: scrollY / document.body.clientHeight,
    });
    sessionStorage.setItem(previewKey, position);
    sessionStorage.setItem(getDocumentKey(), position);
  }

  function restorePosition() {
    if (!previous || previous.fullWidth === isFullWidth()) return;
    // Without a known id, this is the same preview only if VS Code restored the position we saved.
    isRestoring = isRestoring || Math.abs(scrollY - previous.pageFraction * document.body.clientHeight) <= 1;
    const block = document.querySelectorAll(BLOCKS)[previous.block];
    if (!isRestoring || !block) return;

    const { top, height } = block.getBoundingClientRect();
    scrollTo(previous.scrollX, scrollY + top + previous.hiddenFraction * height - previous.gapAbove);
    savePosition();
  }

  // The refreshed page reads the position before VS Code removes this one, so saving it later or
  // when this page unloads would be too late.
  function handleLayoutChange() {
    if (isSettling) restorePosition();
    else savePosition();
  }

  // VS Code can show another document without reloading the page, and only this message names it.
  function trackDocument({ data }) {
    if (data?.type !== "updateContent" || data.source === source) return;
    source = data.source;
    isSettling = false;
  }

  function finishSettling() {
    if (!isSettling) return;
    isSettling = false;
    savePosition();
  }

  for (const input of ["wheel", "pointerdown", "keydown"]) {
    window.addEventListener(input, finishSettling, { capture: true, passive: true });
  }
  // Capturing runs this before VS Code's own listener, which replaces the content.
  window.addEventListener("message", trackDocument, { capture: true });
  window.addEventListener("scroll", handleLayoutChange);
  window.addEventListener("resize", handleLayoutChange);
  window.addEventListener("vscode.markdown.updateContent", handleLayoutChange);
  window.addEventListener("load", () => {
    handleLayoutChange();
    setTimeout(() => {
      handleLayoutChange();
      finishSettling();
    }, SETTLE_MILLISECONDS);
  });
})();
