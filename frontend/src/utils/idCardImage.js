import logo from "../assets/favicon.svg";

export const cardSize = (wide) => (wide ? { w: 640, h: 400 } : { w: 400, h: 640 });

export const loadImage = (src) =>
  new Promise((resolve, reject) => {
    const image = new Image();
    image.onload = () => resolve(image);
    image.onerror = reject;
    image.src = src;
  });

const loadRemoteImage = async (url) => {
  if (!url) return null;
  let objectUrl;
  try {
    const response = await fetch(url, { cache: "no-store" });
    if (!response.ok) return null;
    objectUrl = URL.createObjectURL(await response.blob());
    return await loadImage(objectUrl);
  } catch {
    return null;
  } finally {
    if (objectUrl) URL.revokeObjectURL(objectUrl);
  }
};

export const loadCardAssets = async (avatarUrl, theme) => {
  await Promise.all([
    document.fonts.load(`400 32px ${theme.sans}`),
    document.fonts.load(`600 32px ${theme.sans}`),
    document.fonts.load(`500 32px ${theme.mono}`),
  ]).catch(() => {});
  const [logoImage, avatar] = await Promise.all([loadImage(logo), loadRemoteImage(avatarUrl)]);
  return { logo: logoImage, avatar };
};

export const readTheme = (element) => {
  const styles = getComputedStyle(element);
  const read = (name) => styles.getPropertyValue(name).trim();
  return {
    bg: read("--bg"),
    elevated: read("--elevated"),
    selected: read("--selected"),
    line: read("--line"),
    control: read("--border-control"),
    text: read("--text"),
    muted: read("--text-muted"),
    accent: read("--accent"),
    accentText: read("--accent-text"),
    highlight: read("--highlight"),
    sans: read("--font-sans") || "sans-serif",
    mono: read("--font-mono") || "monospace",
    strength: read("color-scheme") === "dark" ? 0.4 : 0.5,
  };
};

const roundRect = (ctx, x, y, w, h, r) => {
  ctx.beginPath();
  ctx.roundRect(x, y, w, h, r);
};

const circle = (ctx, x, y, r, color) => {
  ctx.beginPath();
  ctx.arc(x, y, r, 0, Math.PI * 2);
  ctx.fillStyle = color;
  ctx.fill();
};

const fitText = (ctx, text, maxWidth) => {
  if (ctx.measureText(text).width <= maxWidth) return text;
  const characters = Array.from(text);
  while (characters.length && ctx.measureText(`${characters.join("")}…`).width > maxWidth) characters.pop();
  return `${characters.join("")}…`;
};

const text = (ctx, value, x, y, { size, weight = 400, family, color, align = "left", maxWidth }) => {
  ctx.font = `${weight} ${size}px ${family}`;
  ctx.fillStyle = color;
  ctx.textAlign = align;
  ctx.textBaseline = "middle";
  ctx.fillText(maxWidth ? fitText(ctx, value, maxWidth) : value, x, y);
};

const contain = (ctx, image, x, y, size) => {
  const scale = size / Math.max(image.width, image.height);
  const w = image.width * scale;
  const h = image.height * scale;
  ctx.drawImage(image, x + (size - w) / 2, y + (size - h) / 2, w, h);
};

const sparkle = (ctx, x, y, r, color) => {
  ctx.beginPath();
  ctx.moveTo(x, y - r);
  ctx.quadraticCurveTo(x, y, x + r, y);
  ctx.quadraticCurveTo(x, y, x, y + r);
  ctx.quadraticCurveTo(x, y, x - r, y);
  ctx.quadraticCurveTo(x, y, x, y - r);
  ctx.fillStyle = color;
  ctx.fill();
};

const moonPhases = (ctx, theme, x, y, r = 7, gap = 24) => {
  [1.7, 0.9, 0, -0.9, -1.7].forEach((offset, index) => {
    const cx = x + (index - 2) * gap;
    ctx.save();
    circle(ctx, cx, y, r, theme.accent);
    ctx.clip();
    if (offset) circle(ctx, cx + (offset > 0 ? 2 - offset : -2 - offset) * r, y, r, theme.bg);
    ctx.restore();
    ctx.beginPath();
    ctx.arc(cx, y, r, 0, Math.PI * 2);
    ctx.strokeStyle = theme.accent;
    ctx.lineWidth = 1;
    ctx.stroke();
  });
};

const slot = (ctx, theme, w) => {
  roundRect(ctx, w / 2 - 34, 12, 68, 12, 6);
  ctx.fillStyle = theme.elevated;
  ctx.fill();
  ctx.strokeStyle = theme.line;
  ctx.lineWidth = 1.5;
  ctx.stroke();
};

const photo = (ctx, theme, data, avatar, cx, cy, r) => {
  ctx.save();
  ctx.shadowColor = "rgba(0, 0, 0, 0.35)";
  ctx.shadowBlur = 36;
  ctx.shadowOffsetY = 16;
  circle(ctx, cx, cy, r, theme.selected);
  ctx.restore();
  ctx.save();
  circle(ctx, cx, cy, r, theme.selected);
  ctx.clip();
  if (avatar) {
    const scale = Math.max((r * 2) / avatar.width, (r * 2) / avatar.height);
    ctx.drawImage(avatar, cx - (avatar.width * scale) / 2, cy - (avatar.height * scale) / 2, avatar.width * scale, avatar.height * scale);
  } else {
    text(ctx, data.initials, cx, cy, { size: r * 0.68, weight: 600, family: theme.sans, color: theme.muted, align: "center" });
  }
  ctx.restore();
};

const qrBlock = (ctx, theme, qr, cx, y) => {
  if (!qr) return;
  const box = 180;
  const half = box / 2;
  roundRect(ctx, cx - half, y, box, box, 16);
  ctx.fillStyle = "#fffcf8";
  ctx.fill();
  ctx.drawImage(qr, cx - half + 11, y + 11, box - 22, box - 22);
  ctx.strokeStyle = theme.accent;
  ctx.lineWidth = 2;
  [[-1, -1], [1, -1], [1, 1], [-1, 1]].forEach(([dx, dy]) => {
    const px = cx + dx * (half + 7);
    const py = y + half + dy * (half + 7);
    ctx.beginPath();
    ctx.moveTo(px - dx * 20, py);
    ctx.lineTo(px, py);
    ctx.lineTo(px, py - dy * 20);
    ctx.stroke();
  });
  roundRect(ctx, cx - 66, y + box + 15, 132, 30, 15);
  ctx.fillStyle = theme.accent;
  ctx.fill();
  text(ctx, "Scan to add", cx, y + box + 31, { size: 14, weight: 600, family: theme.sans, color: theme.bg, align: "center" });
};

const field = (ctx, theme, label, value, x, y, options) => {
  text(ctx, label, x, y, { size: 13, family: theme.mono, color: theme.muted, align: options.align });
  text(ctx, value, x, y + options.size * 0.5 + 13, options);
};

const title = (ctx, theme, images, x, y, size) => {
  contain(ctx, images.logo, x, y - size * 0.6, size * 1.15);
  text(ctx, "ECLIPSE ID", x + size * 1.5, y, { size, weight: 600, family: theme.sans, color: theme.text });
};

const front = (ctx, wide, theme, data, images, qr) => {
  const { sans, mono } = theme;
  const id = data.eclipseId || "Not set";
  const host = data.shareUrl ? new URL(data.shareUrl).host : "Eclipse Chat";

  if (wide) {
    slot(ctx, theme, 640);
    title(ctx, theme, images, 32, 58, 28);
    photo(ctx, theme, data, images.avatar, 108, 200, 74);
    field(ctx, theme, "Name", data.name, 208, 126, { size: 30, weight: 600, family: sans, color: theme.text, maxWidth: 202 });
    field(ctx, theme, "Eclipse ID", `@${id}`, 208, 192, { size: 21, weight: 500, family: mono, color: theme.accentText, maxWidth: 202 });
    field(ctx, theme, data.joined ? "Member since" : "Find me on", data.joined || host, 208, 248, { size: data.joined ? 18 : 15, weight: 600, family: sans, color: theme.text, maxWidth: 202 });
    qrBlock(ctx, theme, qr, 520, 90);
    moonPhases(ctx, theme, 320, 354);
    sparkle(ctx, 420, 54, 9, theme.accent);
    sparkle(ctx, 398, 80, 5, theme.highlight);
    sparkle(ctx, 56, 344, 8, theme.accent);
    sparkle(ctx, 588, 352, 11, theme.accent);
  } else {
    slot(ctx, theme, 400);
    title(ctx, theme, images, 112, 58, 26);
    photo(ctx, theme, data, images.avatar, 200, 176, 82);
    text(ctx, data.name, 200, 292, { size: 32, weight: 600, family: sans, color: theme.text, align: "center", maxWidth: 344 });
    const idStyle = { size: 17, weight: 500, family: mono, color: theme.accentText, align: "center", maxWidth: 170 };
    if (data.joined) {
      field(ctx, theme, "Eclipse ID", `@${id}`, 108, 326, idStyle);
      field(ctx, theme, "Member since", data.joined, 292, 326, { size: 16, weight: 600, family: sans, color: theme.text, align: "center", maxWidth: 170 });
      ctx.fillStyle = theme.line;
      ctx.fillRect(199.5, 320, 1.5, 36);
    } else {
      text(ctx, `@${id}`, 200, 326, { ...idStyle, size: 20, maxWidth: 320 });
      text(ctx, host, 200, 352, { size: 13, family: sans, color: theme.muted, align: "center", maxWidth: 344 });
    }
    qrBlock(ctx, theme, qr, 200, 382);
    sparkle(ctx, 46, 118, 8, theme.accent);
    sparkle(ctx, 352, 210, 5, theme.highlight);
    sparkle(ctx, 52, 470, 7, theme.highlight);
    sparkle(ctx, 350, 520, 11, theme.accent);
  }
};

const back = (ctx, wide, theme, images) => {
  const { w, h } = cardSize(wide);
  const cx = w / 2;
  const cy = wide ? 158 : 262;
  slot(ctx, theme, w);
  contain(ctx, images.logo, cx - 78, cy - 78, 156);
  text(ctx, "Eclipse", cx, cy + (wide ? 118 : 140), { size: 38, weight: 600, family: theme.sans, color: theme.text, align: "center" });
  moonPhases(ctx, theme, cx, h - 72);
  text(ctx, "Made with love in Hyderabad, India", cx, h - 36, { size: 14, family: theme.sans, color: theme.muted, align: "center" });
  [[0.1, 0.18, 9], [0.86, 0.14, 13], [0.16, 0.7, 6], [0.9, 0.62, 7], [0.76, 0.34, 4], [0.22, 0.4, 4]].forEach(([x, y, r]) =>
    sparkle(ctx, w * x, h * y, r, theme.accent)
  );
};

export const drawFace = (ctx, side, { wide, theme, data, images, qr }) => {
  if (side === "front") front(ctx, wide, theme, data, images, qr);
  else back(ctx, wide, theme, images);
};

const background = (ctx, theme, w, h) => {
  const size = Math.min(Math.max(w * 0.55, 224), 416);
  const r = size / 2;
  const cx = w / 2;
  const cy = h * 0.34;
  ctx.fillStyle = theme.bg;
  ctx.fillRect(0, 0, w, h);

  const corona = ctx.createRadialGradient(cx, cy, r * 0.96, cx, cy, r * 1.6);
  corona.addColorStop(0, theme.accent);
  corona.addColorStop(1, `${theme.accent}00`);
  ctx.globalAlpha = theme.strength;
  circle(ctx, cx, cy, r * 1.6, corona);
  ctx.globalAlpha = Math.min(1, theme.strength * 1.6);
  circle(ctx, cx, cy, r, theme.highlight);
  ctx.globalAlpha = 1;
  circle(ctx, cx + size * 0.012, cy - size * 0.01, r * 0.984, theme.bg);
};

export const createIdCardImage = async ({ data, qr, wide, element }) => {
  const theme = readTheme(element);
  const images = await loadCardAssets(data.avatar, theme);
  const { w, h } = cardSize(wide);
  const gap = 24;
  const scale = 2;
  const canvas = document.createElement("canvas");
  canvas.width = (w + gap * 2) * scale;
  canvas.height = (h + gap * 2) * scale;
  const ctx = canvas.getContext("2d");
  ctx.scale(scale, scale);
  ctx.fillStyle = theme.elevated;
  ctx.fillRect(0, 0, canvas.width, canvas.height);

  ctx.translate(gap, gap);
  ctx.save();
  roundRect(ctx, 0, 0, w, h, 24);
  ctx.clip();
  background(ctx, theme, w, h);
  drawFace(ctx, "front", { wide, theme, data, images, qr });
  ctx.restore();
  roundRect(ctx, 0.75, 0.75, w - 1.5, h - 1.5, 23);
  ctx.strokeStyle = theme.line;
  ctx.lineWidth = 1.5;
  ctx.stroke();

  return new Promise((resolve, reject) => {
    canvas.toBlob((blob) => (blob ? resolve(blob) : reject(new Error("Could not create image"))), "image/png");
  });
};