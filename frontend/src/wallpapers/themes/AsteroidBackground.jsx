const SHAPES = [
  "polygon(30% 0, 78% 8%, 100% 46%, 82% 92%, 34% 100%, 0 64%, 8% 22%)",
  "polygon(18% 12%, 62% 0, 100% 34%, 90% 78%, 52% 100%, 6% 82%, 0 40%)",
  "polygon(42% 0, 92% 22%, 100% 68%, 62% 100%, 14% 88%, 0 36%)",
];

const belt = (count, seed, min, max) => {
  let state = seed;
  const next = () => (state = (state * 16807) % 2147483647) / 2147483647;
  return Array.from({ length: count }, (_, index) => ({
    id: index,
    left: next() * 50,
    top: 50 + (next() + next() - 1) * 46,
    size: min + next() * (max - min),
    turn: next() * 360,
    shape: SHAPES[index % SHAPES.length],
  }));
};

const LAYERS = [
  { name: "far", color: "var(--accent)", rocks: belt(46, 13, 3, 8) },
  { name: "near", color: "var(--highlight)", rocks: belt(14, 71, 9, 22) },
];

const STYLES = `
.asteroids {
  --strength: 0.55;
  contain: strict;
}

[data-theme="dark"] .asteroids {
  --strength: 0.45;
}

@media (prefers-color-scheme: dark) {
  :root:not([data-theme]) .asteroids {
    --strength: 0.45;
  }
}

.asteroids-belt {
  position: absolute;
  left: -20%;
  top: 30%;
  width: 140%;
  height: 40%;
  rotate: -18deg;
}

.asteroids-layer {
  position: absolute;
  top: 0;
  left: 0;
  width: 200%;
  height: 100%;
  animation: asteroids-drift linear infinite;
}

.asteroids-far {
  opacity: calc(var(--strength) * 0.7);
  animation-duration: 160s;
}

.asteroids-near {
  opacity: var(--strength);
  animation-duration: 95s;
}

.asteroids-rock {
  position: absolute;
}

@keyframes asteroids-drift {
  to { transform: translateX(-50%); }
}

.asteroids[data-animated="false"] * {
  animation: none !important;
}

@media (prefers-reduced-motion: reduce) {
  .asteroids * {
    animation: none !important;
  }
}
`;

export default function AsteroidBackground({ animated = true, className = "" }) {
  return (
    <>
      <style href="eclipse-asteroids" precedence="default">
        {STYLES}
      </style>
      <div
        aria-hidden="true"
        data-animated={animated}
        className={`asteroids pointer-events-none absolute inset-0 -z-10 overflow-hidden bg-bg ${className}`}
      >
        <div className="asteroids-belt">
          {LAYERS.map((layer) => (
            <div key={layer.name} className={`asteroids-layer asteroids-${layer.name}`}>
              {[0, 50].map((offset) =>
                layer.rocks.map((rock) => (
                  <span
                    key={`${offset}-${rock.id}`}
                    className="asteroids-rock"
                    style={{
                      left: `${offset + rock.left}%`,
                      top: `${rock.top}%`,
                      width: rock.size,
                      height: rock.size,
                      rotate: `${rock.turn}deg`,
                      clipPath: rock.shape,
                      background: layer.color,
                    }}
                  />
                ))
              )}
            </div>
          ))}
        </div>
      </div>
    </>
  );
}
