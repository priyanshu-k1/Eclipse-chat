import { useWallpaper } from '../../wallpapers/wallpaperStore.js';

const Wallpaper = ({ animated = true, className = '' }) => {
  const { Component } = useWallpaper();

  return Component ? <Component animated={animated} className={className} /> : null;
};

export default Wallpaper;
