export function fpsLevel(fps: number): 'good' | 'ok' | 'low' {
  return fps >= 55 ? 'good' : fps >= 30 ? 'ok' : 'low';
}
