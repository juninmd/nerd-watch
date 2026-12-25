/** Picture-in-picture do `<video>` global: só existe onde o navegador oferece (Safari/Chrome/Edge; Firefox não). */
export const canPip = (): boolean => typeof document !== 'undefined' && document.pictureInPictureEnabled === true;

export const togglePip = (video: HTMLVideoElement): void => {
  if (document.pictureInPictureElement) void document.exitPictureInPicture().catch(() => undefined);
  else void video.requestPictureInPicture?.().catch(() => undefined);
};
