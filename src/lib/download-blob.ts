/**
 * Скачивание Blob через временный URL. Отложенный revokeObjectURL снижает гонки
 * (часть браузеров, в т.ч. на базе Chromium, иначе может открыть blob во вкладке).
 */
export function downloadBlob(blob: Blob, fileName: string): void {
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.setAttribute("href", url);
  a.setAttribute("download", fileName);
  a.style.display = "none";
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  window.setTimeout(() => URL.revokeObjectURL(url), 2500);
}
