import { useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { Check, Crop, Maximize2, Minimize2, Move, RotateCcw, Upload, X, ZoomIn, ZoomOut } from 'lucide-react';

/**
 * Displays a compact live badge comparing the image's natural dimensions/aspect
 * against the target frame dimensions.
 */
export function ImageFitStatus({ src, targetWidth, targetHeight }) {
  const [dims, setDims] = useState(null);

  useEffect(() => {
    if (!src) {
      setDims(null);
      return undefined;
    }
    let active = true;
    const img = new window.Image();
    img.onload = () => {
      if (active && img.naturalWidth && img.naturalHeight) {
        setDims({ w: img.naturalWidth, h: img.naturalHeight });
      }
    };
    img.onerror = () => active && setDims(null);
    img.src = src;
    return () => {
      active = false;
    };
  }, [src]);

  if (!src || !dims) return null;

  const targetRatio = targetWidth / targetHeight;
  const actualRatio = dims.w / dims.h;
  const ratioDiff = Math.abs(actualRatio - targetRatio) / targetRatio;
  const ratioOk = ratioDiff <= 0.12;
  const sizeOk = dims.w >= Math.round(targetWidth * 0.5) && dims.h >= Math.round(targetHeight * 0.5);
  const isFit = ratioOk && sizeOk;

  return (
    <span
      className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-bold border ${
        isFit
          ? 'bg-emerald-50 text-emerald-700 border-emerald-200'
          : 'bg-amber-50 text-amber-800 border-amber-200'
      }`}
    >
      {isFit ? <Check className="w-3 h-3" /> : <Crop className="w-3 h-3" />}
      <span>
        {dims.w}×{dims.h} {isFit ? `· Fits ${targetWidth}×${targetHeight}` : `· Frame ${targetWidth}×${targetHeight}`}
      </span>
    </span>
  );
}

/**
 * Compact trigger button to open the interactive Drag & Move Frame Fitter on any image input.
 */
export function FrameFitButton({ onClick, disabled = false, label = 'Drag & Fit' }) {
  return (
    <button
      type="button"
      disabled={disabled}
      onClick={onClick}
      title="Open interactive Drag & Move Frame Editor to position image cleanly at suggested resolution"
      className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-xl bg-[#EAF2FA] hover:bg-[#FEB50D] text-[#09226C] border border-[#09226C]/20 text-[11px] font-bold cursor-pointer shrink-0 disabled:opacity-40"
    >
      <Move className="w-3 h-3" />
      <span>{label}</span>
    </button>
  );
}

/**
 * Interactive high-quality Drag, Pan & Zoom Frame Fitter Modal.
 * Lets admins position any image inside the exact card/banner frame aspect ratio
 * and export at exact target resolution without blurring quality.
 */
export default function ImageFrameFitterModal({ config, onClose, onSaveFile }) {
  const {
    src,
    targetWidth = 960,
    targetHeight = 1200,
    label = 'Card / Banner Image',
    folder = 'banners',
    defaultBg = '#FFFDF8',
  } = config || {};

  const stageRef = useRef(null);
  const dragRef = useRef(null);
  const [imgSrc, setImgSrc] = useState(src || '');
  const [dims, setDims] = useState(null);
  const [loadError, setLoadError] = useState('');
  const [mode, setMode] = useState('cover'); // 'cover' | 'contain' | 'custom'
  const [scale, setScale] = useState(1); // relative to base cover scale
  const [panX, setPanX] = useState(0); // normalized (-limitX..limitX of frame)
  const [panY, setPanY] = useState(0);
  const [bgColor, setBgColor] = useState(defaultBg || '#FFFDF8');
  const [blurSideFill, setBlurSideFill] = useState(false);
  const [losslessPng, setLosslessPng] = useState(false);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    setImgSrc(src || '');
    setPanX(0);
    setPanY(0);
    setScale(1);
    setMode('cover');
    setBlurSideFill(false);
    setLoadError('');
  }, [src]);

  useEffect(() => {
    if (!imgSrc) {
      setDims(null);
      return;
    }
    let active = true;
    const img = new window.Image();
    img.crossOrigin = 'anonymous';
    img.onload = () => {
      if (!active) return;
      if (img.naturalWidth && img.naturalHeight) {
        setDims({ w: img.naturalWidth, h: img.naturalHeight, el: img });
        setLoadError('');
      }
    };
    img.onerror = () => {
      if (active) setLoadError('Could not load image preview. Upload directly from device below.');
    };
    img.src = imgSrc;
    return () => {
      active = false;
    };
  }, [imgSrc]);

  if (!config) return null;

  const targetRatio = targetWidth / targetHeight;
  const imgRatio = dims ? dims.w / dims.h : targetRatio;

  // Compute displayed normalized draw size inside target frame [0..1] x [0..1]
  // At base cover (scale = 1, mode = 'cover'), image completely fills frame.
  let baseNormW = 1;
  let baseNormH = 1;
  if (dims) {
    if (imgRatio >= targetRatio) {
      // Wider than target -> match height in cover
      baseNormH = 1;
      baseNormW = imgRatio / targetRatio;
    } else {
      // Taller than target -> match width in cover
      baseNormW = 1;
      baseNormH = targetRatio / imgRatio;
    }
  }

  const containScaleFactor = dims ? Math.min(1 / baseNormW, 1 / baseNormH) : 1;
  const effectiveScale = scale;
  const normW = baseNormW * effectiveScale;
  const normH = baseNormH * effectiveScale;
  const limitX = Math.max(0.75, Math.abs(normW - 1) / 2 + 0.35);
  const limitY = Math.max(0.75, Math.abs(normH - 1) / 2 + 0.35);
  const isPortraitInWideFrame = Boolean(dims && imgRatio < targetRatio * 0.65);

  const handleLocalFilePick = (file) => {
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string') {
        setImgSrc(reader.result);
        setPanX(0);
        setPanY(0);
        setScale(1);
        setMode('cover');
      }
    };
    reader.readAsDataURL(file);
  };

  const handlePointerDown = (e) => {
    if (!dims || !stageRef.current) return;
    e.currentTarget.setPointerCapture?.(e.pointerId);
    const rect = stageRef.current.getBoundingClientRect();
    dragRef.current = {
      startX: e.clientX,
      startY: e.clientY,
      startPanX: panX,
      startPanY: panY,
      w: rect.width || 1,
      h: rect.height || 1,
    };
  };

  const handlePointerMove = (e) => {
    if (!dragRef.current) return;
    const dx = (e.clientX - dragRef.current.startX) / dragRef.current.w;
    const dy = (e.clientY - dragRef.current.startY) / dragRef.current.h;
    setMode('custom');
    setPanX(Math.max(-limitX, Math.min(limitX, dragRef.current.startPanX + dx)));
    setPanY(Math.max(-limitY, Math.min(limitY, dragRef.current.startPanY + dy)));
  };

  const handlePointerUp = () => {
    dragRef.current = null;
  };

  const handleApply = async () => {
    if (!dims?.el) return;
    setSaving(true);
    setLoadError('');
    try {
      const canvas = document.createElement('canvas');
      canvas.width = targetWidth;
      canvas.height = targetHeight;
      const ctx = canvas.getContext('2d');
      ctx.imageSmoothingEnabled = true;
      ctx.imageSmoothingQuality = 'high';

      ctx.fillStyle = bgColor || '#FFFDF8';
      ctx.fillRect(0, 0, targetWidth, targetHeight);

      if (blurSideFill) {
        ctx.save();
        ctx.filter = 'blur(34px) saturate(1.1) brightness(0.95)';
        const bgDrawW = baseNormW * targetWidth * 1.12;
        const bgDrawH = baseNormH * targetHeight * 1.12;
        ctx.drawImage(
          dims.el,
          (targetWidth - bgDrawW) / 2,
          (targetHeight - bgDrawH) / 2,
          bgDrawW,
          bgDrawH
        );
        ctx.restore();
      }

      const drawW = normW * targetWidth;
      const drawH = normH * targetHeight;
      const drawX = (targetWidth - drawW) / 2 + panX * targetWidth;
      const drawY = (targetHeight - drawH) / 2 + panY * targetHeight;

      ctx.drawImage(dims.el, drawX, drawY, drawW, drawH);

      const outMime = losslessPng ? 'image/png' : 'image/webp';
      const outExt = losslessPng ? 'png' : 'webp';
      const blob = await new Promise((resolve) => canvas.toBlob(resolve, outMime, 0.97));
      if (!blob) throw new Error('Unable to render framed image.');
      const file = new File([blob], `mows-framed-${targetWidth}x${targetHeight}.${outExt}`, { type: outMime });
      await onSaveFile(file, folder);
      onClose();
    } catch (err) {
      setLoadError(err?.message || 'Could not export framed image.');
    } finally {
      setSaving(false);
    }
  };

  const maxFrameHeight = targetRatio >= 1.8 ? 250 : 380;
  const fitPreviewScale = Math.min(540 / targetWidth, maxFrameHeight / targetHeight);
  const stageW = Math.max(160, Math.round(targetWidth * fitPreviewScale));

  return createPortal(
    <div className="fixed inset-0 z-[1000] bg-black/65 backdrop-blur-xs flex items-center justify-center p-3 sm:p-6">
      <div className="bg-white rounded-3xl max-w-3xl w-full max-h-[94vh] flex flex-col overflow-hidden shadow-2xl border border-[#09226C]/15">
        <div className="px-5 sm:px-6 py-4 border-b border-[#09226C]/10 flex items-center justify-between bg-white shrink-0">
          <div>
            <h3 className="font-display text-2xl text-[#09226C] leading-none">
              Drag &amp; Fit Image Frame — {label}
            </h3>
            <p className="text-[11px] text-[#09226C]/65 mt-1">
              Suggested Frame: <strong>{targetWidth} × {targetHeight} px</strong>
              {dims ? ` · Source: ${dims.w} × ${dims.h} px` : ''} · Drag inside box &amp; adjust zoom to position exact area
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close frame editor"
            className="p-1.5 rounded-full hover:bg-[#FFF9EB] text-[#09226C] cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="flex-1 overflow-y-auto px-5 sm:px-6 py-4 space-y-4">
          {/* Interactive Stage */}
          <div className="rounded-2xl bg-[#F4F7FC] border border-[#09226C]/12 p-4 flex flex-col items-center justify-center gap-3">
            <div
              ref={stageRef}
              onPointerDown={handlePointerDown}
              onPointerMove={handlePointerMove}
              onPointerUp={handlePointerUp}
              onPointerCancel={handlePointerUp}
              style={{
                width: '100%',
                maxWidth: `${stageW}px`,
                aspectRatio: `${targetWidth} / ${targetHeight}`,
                backgroundColor: bgColor,
              }}
              className="relative rounded-xl overflow-hidden border-2 border-[#09226C] shadow-md select-none touch-none cursor-grab active:cursor-grabbing"
            >
              {dims && blurSideFill && (
                <img
                  src={imgSrc}
                  alt=""
                  draggable={false}
                  style={{
                    width: `${baseNormW * 112}%`,
                    height: `${baseNormH * 112}%`,
                    left: `${(0.5 - (baseNormW * 1.12) / 2) * 100}%`,
                    top: `${(0.5 - (baseNormH * 1.12) / 2) * 100}%`,
                  }}
                  className="absolute max-w-none max-h-none pointer-events-none select-none blur-xl saturate-110 brightness-95"
                />
              )}
              {dims ? (
                <img
                  src={imgSrc}
                  alt="Frame preview"
                  draggable={false}
                  style={{
                    width: `${normW * 100}%`,
                    height: `${normH * 100}%`,
                    left: `${(0.5 - normW / 2 + panX) * 100}%`,
                    top: `${(0.5 - normH / 2 + panY) * 100}%`,
                  }}
                  className="absolute z-[1] max-w-none max-h-none pointer-events-none select-none"
                />
              ) : (
                <div className="w-full h-full flex items-center justify-center text-xs text-[#09226C]/60 p-6 text-center">
                  {loadError || 'Upload an image below to drag and position it inside this exact frame.'}
                </div>
              )}

              {/* Subtle rule-of-thirds guides */}
              <div className="absolute inset-0 pointer-events-none border border-white/30">
                <div className="absolute inset-x-0 top-1/3 border-t border-dashed border-white/35" />
                <div className="absolute inset-x-0 top-2/3 border-t border-dashed border-white/35" />
                <div className="absolute inset-y-0 left-1/3 border-l border-dashed border-white/35" />
                <div className="absolute inset-y-0 left-2/3 border-l border-dashed border-white/35" />
              </div>

              <span className="absolute bottom-2 left-2 z-10 px-2.5 py-0.5 rounded-full bg-black/65 text-white text-[10px] font-bold pointer-events-none">
                Drag photo to move · Frame {targetWidth}×{targetHeight}
              </span>
            </div>

            {isPortraitInWideFrame && (
              <p className="text-[11px] text-amber-800 bg-amber-50 border border-amber-200 rounded-xl px-3 py-1.5 text-center max-w-xl">
                Portrait photo (`{dims.w}×{dims.h}`) inside a wide banner (`{targetWidth}×{targetHeight}`): either drag vertically after clicking <strong>Fill Frame</strong>, turn ON <strong>Soft Blur Fill</strong> below for studio-blended sides, or pick a landscape photo.
              </p>
            )}

            {loadError && (
              <p className="text-xs text-red-600 font-semibold">{loadError}</p>
            )}
          </div>

          {/* Controls */}
          <div className="grid sm:grid-cols-2 gap-3 bg-[#FFFDF8] rounded-2xl border border-[#09226C]/12 p-3.5">
            <div className="space-y-2">
              <div className="flex items-center justify-between text-xs font-bold text-[#09226C]">
                <span>Zoom / Crop Border ({Math.round(effectiveScale * 100)}%)</span>
                <div className="flex items-center gap-1">
                  <button
                    type="button"
                    onClick={() => {
                      setMode('custom');
                      setScale((s) => Math.max(0.2, Number((s - 0.1).toFixed(2))));
                    }}
                    className="p-1 rounded-lg border border-[#09226C]/20 bg-white cursor-pointer"
                    aria-label="Zoom out"
                  >
                    <ZoomOut className="w-3.5 h-3.5" />
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setMode('custom');
                      setScale((s) => Math.min(3.5, Number((s + 0.1).toFixed(2))));
                    }}
                    className="p-1 rounded-lg border border-[#09226C]/20 bg-white cursor-pointer"
                    aria-label="Zoom in"
                  >
                    <ZoomIn className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>
              <input
                type="range"
                min="0.2"
                max="3.5"
                step="0.02"
                value={effectiveScale}
                onChange={(e) => {
                  setMode('custom');
                  setScale(Number(e.target.value));
                }}
                className="w-full accent-[#09226C]"
              />
              <div className="flex flex-wrap gap-1.5 text-[11px]">
                <button
                  type="button"
                  onClick={() => {
                    setMode('cover');
                    setScale(1);
                    setPanX(0);
                    setPanY(0);
                  }}
                  className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-full font-bold border cursor-pointer ${
                    mode === 'cover' ? 'bg-[#09226C] text-white border-[#09226C]' : 'bg-white text-[#09226C] border-[#09226C]/20'
                  }`}
                >
                  <Maximize2 className="w-3 h-3" /> Fill Frame (Edge-to-Edge)
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setMode('contain');
                    setScale(containScaleFactor);
                    setPanX(0);
                    setPanY(0);
                    if (isPortraitInWideFrame) setBlurSideFill(true);
                  }}
                  className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-full font-bold border cursor-pointer ${
                    mode === 'contain' ? 'bg-[#09226C] text-white border-[#09226C]' : 'bg-white text-[#09226C] border-[#09226C]/20'
                  }`}
                >
                  <Minimize2 className="w-3 h-3" /> Fit Whole Image
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setPanX(0);
                    setPanY(0);
                  }}
                  className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full font-bold border bg-white text-[#09226C] border-[#09226C]/20 cursor-pointer"
                >
                  <RotateCcw className="w-3 h-3" /> Center
                </button>
              </div>
            </div>

            <div className="space-y-2.5 text-xs">
              <div className="flex items-center justify-between gap-2">
                <label className="font-bold text-[#09226C]">Frame Backdrop Colour:</label>
                <div className="flex items-center gap-1.5">
                  {['#FFFDF8', '#FFFFFF', '#FFF4D6', '#EAF2FA'].map((clr) => (
                    <button
                      key={clr}
                      type="button"
                      onClick={() => setBgColor(clr)}
                      className={`w-6 h-6 rounded-full border cursor-pointer ${
                        bgColor === clr ? 'ring-2 ring-[#09226C]' : 'border-[#09226C]/25'
                      }`}
                      style={{ backgroundColor: clr }}
                    />
                  ))}
                  <input
                    type="color"
                    value={bgColor}
                    onChange={(e) => setBgColor(e.target.value)}
                    className="w-7 h-7 rounded-lg border border-[#09226C]/20 cursor-pointer"
                  />
                </div>
              </div>

              <label className="inline-flex items-center gap-2 font-semibold text-[#09226C] cursor-pointer">
                <input
                  type="checkbox"
                  checked={blurSideFill}
                  onChange={(e) => setBlurSideFill(e.target.checked)}
                  className="accent-[#09226C]"
                />
                Soft Studio Blur Fill (blends blank sides for portrait photos in wide banners)
              </label>

              <label className="inline-flex items-center gap-2 font-semibold text-[#09226C] cursor-pointer">
                <input
                  type="checkbox"
                  checked={losslessPng}
                  onChange={(e) => setLosslessPng(e.target.checked)}
                  className="accent-[#09226C]"
                />
                Export Lossless PNG (100% crispness; unchecked = 97% WebP)
              </label>

              <div>
                <label className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-[#FFF4D6] border border-[#FEB50D] text-xs font-bold text-[#09226C] cursor-pointer">
                  <Upload className="w-3.5 h-3.5" /> Pick Different Photo From Device
                  <input
                    type="file"
                    accept="image/*"
                    className="hidden"
                    onChange={(e) => handleLocalFilePick(e.target.files?.[0])}
                  />
                </label>
              </div>
            </div>
          </div>
        </div>

        <div className="px-5 sm:px-6 py-3.5 border-t border-[#09226C]/10 bg-[#FFF9EB]/60 flex items-center justify-between gap-3 shrink-0">
          <span className="text-[11px] text-[#09226C]/70">
            Tip: To remove outer frame borders on card photos, zoom slightly (&gt;115%) and drag to center the model.
          </span>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 rounded-full border border-[#09226C]/25 text-xs font-bold text-[#09226C] cursor-pointer"
            >
              Cancel
            </button>
            <button
              type="button"
              disabled={!dims || saving}
              onClick={handleApply}
              className="px-5 py-2 rounded-full bg-[#FEB50D] text-[#09226C] text-xs font-extrabold hover:brightness-95 cursor-pointer disabled:opacity-45"
            >
              {saving ? 'Saving Framed Image...' : `Save & Apply (${targetWidth}×${targetHeight})`}
            </button>
          </div>
        </div>
      </div>
    </div>,
    document.body
  );
}
