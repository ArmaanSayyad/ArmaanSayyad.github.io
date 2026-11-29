/* Thumbnails render the real current pages, so old concept images cannot drift from the build. */
(() => {
  const observer = new ResizeObserver(entries => {
    for (const entry of entries) {
      const frame = entry.target.querySelector('.study-live-preview');
      if (frame) frame.style.transform = `scale(${entry.contentRect.width / 1440})`;
    }
  });
  for (const box of document.querySelectorAll('.study-image')) observer.observe(box);
})();
