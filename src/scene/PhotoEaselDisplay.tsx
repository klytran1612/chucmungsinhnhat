import { useEffect, useMemo } from 'react';
import { createPortal } from '@react-three/fiber';
import * as THREE from 'three';
import { BIRTHDAY_INFO } from '../config/birthday';

interface PhotoEaselDisplayProps {
  anchor: THREE.Object3D | null;
}

/**
 * Renders Khánh Ly's crisp real portrait photo (/khanhly.png) with exact aspect-ratio framing
 * and sharp Vietnamese typography ("Happy Birthday / Khánh Ly / 31/12/2026") onto the wooden easel.
 */
export function PhotoEaselDisplay({ anchor }: PhotoEaselDisplayProps) {
  const { texture, redraw } = useMemo(() => {
    const w = 1024;
    const h = 1360;
    const canvas = document.createElement('canvas');
    canvas.width = w;
    canvas.height = h;
    const ctx = canvas.getContext('2d');

    const tex = new THREE.CanvasTexture(canvas);
    tex.colorSpace = THREE.SRGBColorSpace;
    tex.anisotropy = 8;
    tex.minFilter = THREE.LinearMipmapLinearFilter;
    tex.magFilter = THREE.LinearFilter;

    let loadedImg: HTMLImageElement | null = null;

    const draw = () => {
      if (!ctx) return;
      ctx.clearRect(0, 0, w, h);

      // Warm cream archival matte card
      const bgGrad = ctx.createLinearGradient(0, 0, 0, h);
      bgGrad.addColorStop(0, '#fffcf6');
      bgGrad.addColorStop(1, '#f7ecdc');
      ctx.fillStyle = bgGrad;
      ctx.fillRect(0, 0, w, h);

      // Delicate rose-gold inner border
      ctx.strokeStyle = '#d6a57c';
      ctx.lineWidth = 6;
      ctx.strokeRect(24, 24, w - 48, h - 48);

      // Photo window (portrait 3:4 clean aspect matching khanhly.png)
      const boxX = 68;
      const boxY = 66;
      const boxW = w - 136; // 888
      const boxH = 920;

      // Soft warm shadow under photo matte
      ctx.save();
      ctx.shadowColor = 'rgba(84, 52, 42, 0.16)';
      ctx.shadowBlur = 18;
      ctx.shadowOffsetY = 8;
      ctx.fillStyle = '#ffffff';
      ctx.fillRect(boxX - 10, boxY - 10, boxW + 20, boxH + 20);
      ctx.restore();

      ctx.strokeStyle = '#dfb591';
      ctx.lineWidth = 3;
      ctx.strokeRect(boxX - 10, boxY - 10, boxW + 20, boxH + 20);

      // Draw real photo preserving natural aspect ratio (object-fit: cover anchored gently upward)
      ctx.save();
      ctx.beginPath();
      ctx.rect(boxX, boxY, boxW, boxH);
      ctx.clip();

      if (loadedImg && loadedImg.naturalWidth > 0 && loadedImg.naturalHeight > 0) {
        const imgAspect = loadedImg.naturalWidth / loadedImg.naturalHeight;
        const boxAspect = boxW / boxH;
        let sx = 0;
        let sy = 0;
        let sw = loadedImg.naturalWidth;
        let sh = loadedImg.naturalHeight;

        if (imgAspect > boxAspect) {
          sw = loadedImg.naturalHeight * boxAspect;
          sx = (loadedImg.naturalWidth - sw) * 0.5;
        } else {
          sh = loadedImg.naturalWidth / boxAspect;
          // Anchor slightly toward upper-middle so her smiling face & red ribbon stay centered cleanly
          sy = (loadedImg.naturalHeight - sh) * 0.36;
        }
        ctx.drawImage(loadedImg, sx, sy, sw, sh, boxX, boxY, boxW, boxH);
      } else {
        const ph = ctx.createLinearGradient(boxX, boxY, boxX, boxY + boxH);
        ph.addColorStop(0, '#f5d9df');
        ph.addColorStop(1, '#fbead8');
        ctx.fillStyle = ph;
        ctx.fillRect(boxX, boxY, boxW, boxH);
      }
      ctx.restore();

      // Subtle decorative divider line + little pastel diamond
      const divY = 1028;
      ctx.strokeStyle = '#d49975';
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.moveTo(150, divY);
      ctx.lineTo(w / 2 - 22, divY);
      ctx.moveTo(w / 2 + 22, divY);
      ctx.lineTo(w - 150, divY);
      ctx.stroke();

      ctx.fillStyle = '#e67e96';
      ctx.beginPath();
      ctx.moveTo(w / 2, divY - 10);
      ctx.lineTo(w / 2 + 10, divY);
      ctx.lineTo(w / 2, divY + 10);
      ctx.lineTo(w / 2 - 10, divY);
      ctx.closePath();
      ctx.fill();

      // Crisp Vietnamese Typography
      ctx.save();
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';

      // "Happy Birthday"
      ctx.font = '700 62px "Quicksand", "Playfair Display", sans-serif';
      ctx.fillStyle = '#8b2f45';
      ctx.fillText(BIRTHDAY_INFO.easelGreeting, w / 2, 1094);

      // "Khánh Ly" (with crisp Vietnamese diacritics)
      ctx.font = '800 92px "Playfair Display", Georgia, serif';
      ctx.fillStyle = '#4a1b26';
      ctx.fillText(BIRTHDAY_INFO.honoree, w / 2, 1188);

      // "31/12/2026"
      ctx.font = '700 50px "Quicksand", sans-serif';
      ctx.fillStyle = '#a44d5c';
      ctx.fillText(BIRTHDAY_INFO.dateText, w / 2, 1272);
      ctx.restore();

      tex.needsUpdate = true;
    };

    const setImg = (img: HTMLImageElement) => {
      loadedImg = img;
      draw();
    };

    draw();
    return { texture: tex, redraw: { draw, setImg } };
  }, []);

  useEffect(() => {
    let cancelled = false;
    const img = new Image();
    img.decoding = 'async';
    img.onload = () => {
      if (!cancelled) redraw.setImg(img);
    };
    img.src = BIRTHDAY_INFO.photoUrl;

    if (typeof document !== 'undefined' && document.fonts?.ready) {
      document.fonts.ready.then(() => {
        if (!cancelled) redraw.draw();
      });
    }

    return () => {
      cancelled = true;
      texture.dispose();
    };
  }, [redraw, texture]);

  if (!anchor) return null;

  return createPortal(
    <mesh position={[0, 0, 0.008]}>
      <planeGeometry args={[0.9, 1.2]} />
      <meshBasicMaterial map={texture} toneMapped={false} />
    </mesh>,
    anchor,
  );
}
