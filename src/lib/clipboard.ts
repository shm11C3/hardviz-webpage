/**
 * Copies `text` to the clipboard. Where the Clipboard API is missing (an
 * insecure context or an older browser), falls back to `execCommand("copy")`
 * on a hidden textarea. Resolves to whether the text was copied; rejects if
 * the Clipboard API refuses.
 */
export async function writeClipboard(text: string): Promise<boolean> {
  if (navigator.clipboard?.writeText) {
    await navigator.clipboard.writeText(text);
    return true;
  }

  const textarea = document.createElement("textarea");
  textarea.value = text;
  textarea.setAttribute("readonly", "");
  textarea.style.position = "fixed";
  textarea.style.top = "-9999px";
  document.body.append(textarea);
  textarea.select();

  try {
    return document.execCommand("copy");
  } finally {
    textarea.remove();
  }
}
