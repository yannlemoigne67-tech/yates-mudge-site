// 400 images : f_001.webp à f_400.webp (à la racine du dépôt)
const N = 400;
const src = (i) => `f_${String(i + 1).padStart(3, "0")}.webp`;

const section = document.getElementById("experience");
const canvas = document.getElementById("watch-canvas");
const ctx = canvas.getContext("2d");
const bar = document.getElementById("load-bar");
const depthLeft = document.getElementById("depth-left");
const depthRight = document.getElementById("depth-right");
const modelTag = document.getElementById("model-tag");
const captions = [...document.querySelectorAll(".caption")];
const reduce = matchMedia("(prefers-reduced-motion: reduce)").matches;

const imgs = new Array(N);
const bgCache = {};
const lumCache = {};
let W = 0, H = 0, current = 0, target = 0, lastDrawn = -1, loaded = 0, next = 0;

// Couleur du coin de l'image + luminosité moyenne sur une zone pour éviter un faux diagnostic
const probe = document.createElement("canvas");
probe.width = probe.height = 8;
const pctx = probe.getContext("2d", { willReadFrequently: true });

function bgOf(i) {
  if (bgCache[i]) return bgCache[i];
  pctx.drawImage(imgs[i], 2, 2, 8, 8, 0, 0, 8, 8);
  const data = pctx.getImageData(0, 0, 8, 8).data;
  let rSum = 0, gSum = 0, bSum = 0, lumSum = 0;
  const count = data.length / 4;

  for (let k = 0; k < data.length; k += 4) {
    const r = data[k];
    const g = data[k + 1];
    const b = data[k + 2];
    rSum += r;
    gSum += g;
    bSum += b;
    lumSum += (0.299 * r + 0.587 * g + 0.114 * b) / 255;
  }

  lumCache[i] = lumSum / count;
  return (bgCache[i] = `rgb(${Math.round(rSum / count)},${Math.round(gSum / count)},${Math.round(bSum / count)})`);
}

function pump() {
  if (next >= N) return;
  const i = next++;
  const im = new Image();
  im.onload = im.onerror = () => {
    imgs[i] = im.naturalWidth ? im : null;
    if (bar) {
      bar.style.width = (++loaded / N) * 100 + "%";
      if (loaded === N) bar.style.opacity = 0;
    }
    pump();
  };
  im.src = src(i);
}
for (let k = 0; k < 6; k++) pump();

function nearest(i) {
  for (let j = i; j >= 0; j--) if (imgs[j]) return j;
  return -1;
}

function resize() {
  const dpr = Math.min(window.devicePixelRatio || 1, 2);
  W = canvas.clientWidth;
  H = canvas.clientHeight;
  canvas.width = W * dpr;
  canvas.height = H * dpr;
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  ctx.imageSmoothingQuality = "high";
  lastDrawn = -1;
}

function draw(i) {
  const im = imgs[i];
  const landscape = W / H >= 1.2;
  const s = landscape
    ? Math.max(W / im.naturalWidth, H / im.naturalHeight)
    : (W / im.naturalWidth) * 2.1;
  const w = im.naturalWidth * s;
  const h = im.naturalHeight * s;
  ctx.fillStyle = bgOf(i);
  ctx.fillRect(0, 0, W, H);
  ctx.drawImage(im, (W - w) / 2, (H - h) / 2, w, h);

  // Passe en mode sombre uniquement quand la scène est franchement sombre
  document.body.classList.toggle("dark-scene", lumCache[i] < 0.28);
}

function progress() {
  if (!section) return 0;
  const r = section.getBoundingClientRect();
  const max = section.offsetHeight - window.innerHeight;
  if (max <= 0) return 0;
  return Math.min(Math.max(-r.top / max, 0), 1);
}

function loop() {
  const p = progress();
  target = p * (N - 1);
  current += reduce ? target - current : (target - current) * 0.15;
  const i = nearest(Math.round(current));
  if (i >= 0 && i !== lastDrawn) {
    draw(i);
    lastDrawn = i;
  }

  const showDepth = p < 0.09;
  if (depthLeft) depthLeft.classList.toggle("on", showDepth);
  if (depthRight) depthRight.classList.toggle("on", showDepth);
  if (modelTag) modelTag.classList.toggle("on", p < 0.14);

  captions.forEach((c) => c.classList.toggle("on", p >= +c.dataset.a && p < +c.dataset.b));
  requestAnimationFrame(loop);
}

addEventListener("resize", resize);
resize();
requestAnimationFrame(loop);
