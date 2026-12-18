// Browser APIs the screen readers use that lib.dom does not describe yet (Chromium only).
interface Window {
  webkitAudioContext?: typeof AudioContext;
  documentPictureInPicture?: { requestWindow(options?: { width?: number; height?: number }): Promise<Window> };
}
declare var documentPictureInPicture: Window["documentPictureInPicture"];
interface DisplayMediaStreamOptions {
  selfBrowserSurface?: "include" | "exclude";
  preferCurrentTab?: boolean;
  surfaceSwitching?: "include" | "exclude";
  monitorTypeSurfaces?: "include" | "exclude";
}
declare class MediaStreamTrackProcessor<T = VideoFrame> {
  constructor(init: { track: MediaStreamTrack; maxBufferSize?: number });
  readonly readable: ReadableStream<T>;
}
