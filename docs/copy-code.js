const button = document.getElementById('copy-code');
const code = document.getElementById('downloader-code');
const status = document.getElementById('copy-status');

button.hidden = false;
button.addEventListener('click', async () => {
  try {
    await navigator.clipboard.writeText(code.textContent.trim());
    status.textContent = status.dataset.copied;
  } catch {
    const selection = window.getSelection();
    const range = document.createRange();
    range.selectNodeContents(code);
    selection.removeAllRanges();
    selection.addRange(range);
    status.textContent = status.dataset.copyFallback;
  }
});
