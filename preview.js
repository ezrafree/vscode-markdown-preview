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

// Percentage column widths inflate a table's max-content size, so styles.css takes the size
// that the content needs from --content-size for tables that have them.
(function () {
  const FULL_WIDTH_TABLES = ".markdown-body:has(.full-width-tables) > table:not(.frontmatter)";
  const UNCONSTRAINED_WIDTH = 100000;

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

  function updateContentSizes() {
    for (const table of document.querySelectorAll(FULL_WIDTH_TABLES)) {
      const percentageElements = [...table.querySelectorAll("th, td, col, colgroup")].filter(hasPercentageWidth);
      if (!percentageElements.length) continue;
      const size = withTemporaryStyles([table], () => measureContentSize(table, percentageElements));
      table.style.setProperty("--content-size", `${size}px`);
    }
  }

  updateContentSizes();
  new MutationObserver(updateContentSizes).observe(document.body, { childList: true });
  window.addEventListener("vscode.markdown.updateContent", updateContentSizes);
  document.addEventListener("load", updateContentSizes, true);
})();
