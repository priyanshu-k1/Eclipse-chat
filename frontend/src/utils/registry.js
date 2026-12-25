import CresentmoonBackground from '../wallpapers/CresentmoonBackground';
import NebulaBackground from "../wallpapers/NebulaBackground";
import StarfieldBackground from "../wallpapers/StarfieldBackground";
import OrbitBackground from "../wallpapers/OrbitBackground";
import HorizonBackground from "../wallpapers/HorizonBackground";
import CometBackground from "../wallpapers/CometBackground";
import ConstellationBackground from "../wallpapers/ConstellationBackground";
import EclipseBackground from "../wallpapers/EclipseBackground";
import GalaxyBackground from "../wallpapers/GalaxyBackground";
import PulsarBackground from "../wallpapers/PulsarBackground";
import AsteroidBackground from "../wallpapers/AsteroidBackground";
import MoonPhaseBackground from "../wallpapers/MoonPhaseBackground";
import RingedPlanetBackground from "../wallpapers/RingedPlanetBackground";
import BlackHoleBackground from "../wallpapers/BlackHoleBackground";
import SatelliteBackground from "../wallpapers/SatelliteBackground";
import AuroraBackground from "../wallpapers/AuroraBackground";
import WarpBackground from "../wallpapers/WarpBackground";
import RocketBackground from "../wallpapers/RocketBackground";
import WormholeBackground from "../wallpapers/WormholeBackground";

export const WALLPAPERS = [
      { id: 'plain', label: 'Plain',animated: false, Component: null },
      { id: 'crescent', label: 'Crescent',animated: false, Component: CresentmoonBackground },
      { id: 'NebulaBackground', label: 'Nebula',animated: false, Component: NebulaBackground },
      { id: 'StarfieldBackground', label: 'Starfield',animated: true, Component: StarfieldBackground },
      { id: 'OrbitBackground', label: 'Orbit',animated: true, Component: OrbitBackground },
      { id: 'HorizonBackground', label: 'Horizon', animated: false, Component: HorizonBackground },
      { id: 'CometBackground', label: 'Comet',animated: true, Component: CometBackground },
      { id: 'ConstellationBackground', label: 'Constellation', animated: false, Component: ConstellationBackground },
      { id: 'EclipseBackground', label: 'Eclipse',animated: true, Component: EclipseBackground },
      { id: 'GalaxyBackground', label: 'Galaxy',animated: true, Component: GalaxyBackground },
      { id: 'PulsarBackground', label: 'Pulsar',animated: true, Component: PulsarBackground },
      { id: 'AsteroidBackground', label: 'Asteroids',animated: true, Component: AsteroidBackground },
      { id: 'MoonPhaseBackground', label: 'Moon Phases',animated: true, Component: MoonPhaseBackground },
      { id: 'RingedPlanetBackground', label: 'Ringed Planets',animated: true, Component: RingedPlanetBackground },
      { id: 'BlackHoleBackground', label: 'Black Holes',animated: true, Component: BlackHoleBackground },
      { id: 'SatelliteBackground', label: 'Satellites',animated: true, Component: SatelliteBackground },
      { id: 'AuroraBackground', label: 'Auroras',animated: true, Component: AuroraBackground },
      { id: 'WarpBackground', label: 'Warp Drive',animated: true, Component: WarpBackground },
      { id: 'RocketBackground', label: 'Rockets',animated: true, Component: RocketBackground },
      { id: 'WormholeBackground', label: 'Wormholes',animated: true, Component: WormholeBackground },
];

export const DEFAULT_WALLPAPER_ID = 'plain';

export const findWallpaper = (id) =>
  WALLPAPERS.find((wallpaper) => wallpaper.id === id) ||
  WALLPAPERS.find((wallpaper) => wallpaper.id === DEFAULT_WALLPAPER_ID);