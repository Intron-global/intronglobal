// Best effort on GitHub Pages. Other hosts also deny frames in HTTP headers.
if (window.self !== window.top) {
  document.documentElement.inert = true;
  document.documentElement.hidden = true;
}
