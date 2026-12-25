/** Save a Blob as a file on the device: the one place a download link is made. */
export function downloadBlob(
  name: string,
  blob: Blob,
  { attach = false, revokeMs = 1000 }: { attach?: boolean; revokeMs?: number } = {},
) {
  const url = URL.createObjectURL(blob);
  const a = Object.assign(document.createElement('a'), { href: url, download: name });
  // `attach`: the link is in the page while it is clicked, which some browsers need.
  if (attach) {
    a.style.display = 'none';
    document.body.appendChild(a);
  }
  try {
    a.click();
  } finally {
    if (attach) a.remove();
    setTimeout(() => URL.revokeObjectURL(url), revokeMs);
  }
}
