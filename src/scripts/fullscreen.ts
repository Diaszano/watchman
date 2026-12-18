export async function toggleFullscreen(element?: HTMLElement): Promise<void> {
  if (document.fullscreenElement) {
    await document.exitFullscreen().catch(() => {});
    return;
  }
  const target = element ?? document.documentElement;
  if (target.requestFullscreen) {
    await target.requestFullscreen().catch(() => {});
  }
}
