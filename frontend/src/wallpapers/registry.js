import CresentmoonBackground from './themes/CresentmoonBackground';
import NebulaBackground from "./themes/NebulaBackground";
import StarfieldBackground from "./themes/StarfieldBackground";
import OrbitBackground from "./themes/OrbitBackground";
import HorizonBackground from "./themes/HorizonBackground";
import CometBackground from "./themes/CometBackground";
import ConstellationBackground from "./themes/ConstellationBackground";
import EclipseBackground from "./themes/EclipseBackground";
import GalaxyBackground from "./themes/GalaxyBackground";
import PulsarBackground from "./themes/PulsarBackground";
import AsteroidBackground from "./themes/AsteroidBackground";
import MoonPhaseBackground from "./themes/MoonPhaseBackground";

export const WALLPAPERS = [
      { id: 'crescent', label: 'Crescent', Component: CresentmoonBackground },
      { id: 'plain', label: 'Plain', Component: null },
      { id: 'NebulaBackground', label: 'Nebula', Component: NebulaBackground },
      { id: 'StarfieldBackground', label: 'Starfield', Component: StarfieldBackground },
      { id: 'OrbitBackground', label: 'Orbit', Component: OrbitBackground },
      { id: 'HorizonBackground', label: 'Horizon', Component: HorizonBackground },
      { id: 'CometBackground', label: 'Comet', Component: CometBackground },
      { id: 'ConstellationBackground', label: 'Constellation', Component: ConstellationBackground },
      { id: 'EclipseBackground', label: 'Eclipse', Component: EclipseBackground },
      { id: 'GalaxyBackground', label: 'Galaxy', Component: GalaxyBackground },
      { id: 'PulsarBackground', label: 'Pulsar', Component: PulsarBackground },
      { id: 'AsteroidBackground', label: 'Asteroids', Component: AsteroidBackground },
      { id: 'MoonPhaseBackground', label: 'Moon Phases', Component: MoonPhaseBackground },
];

export const DEFAULT_WALLPAPER_ID = 'NebulaBackground';

export const findWallpaper = (id) =>
  WALLPAPERS.find((wallpaper) => wallpaper.id === id) ||
  WALLPAPERS.find((wallpaper) => wallpaper.id === DEFAULT_WALLPAPER_ID);