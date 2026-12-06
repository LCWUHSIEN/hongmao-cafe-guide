export type EntranceSpace = {
  tick(progress: number, zoom?: number, focusX?: number, focusY?: number): void
  tickBrew(progress: number): void
  dispose(): void
}
export function makeEntranceSpace(host: HTMLElement, closedUrl: string,
 onFailure: () => void, signal: AbortSignal): Promise<EntranceSpace>
