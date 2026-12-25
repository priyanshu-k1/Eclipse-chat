let activeElement = null;

export const claimPlayback = (element) => {
  if (activeElement && activeElement !== element) activeElement.pause();
  activeElement = element;
};

export const releasePlayback = (element) => {
  if (activeElement === element) activeElement = null;
};
