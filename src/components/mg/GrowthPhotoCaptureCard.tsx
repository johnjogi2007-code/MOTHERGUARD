import React, { useEffect, useRef, useState } from 'react';
import {
  Camera,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Maximize2,
  Ruler,
  Trash2,
  Upload,
  X,
} from 'lucide-react';
import { ChildRecord, GrowthPhotoRecord, GrowthRecord } from '../../types/motherguard';
import { formatLocalDate } from '../../services/db';

interface GrowthPhotoCaptureCardProps {
  child: ChildRecord;
  latestRecord?: GrowthRecord;
  photos: GrowthPhotoRecord[];
  onAddPhoto: (photo: Omit<GrowthPhotoRecord, 'id'>) => void;
  onDeletePhoto: (id: string) => void;
}

const ALLOWED_IMAGE_MIME = new Set([
  'image/jpeg',
  'image/png',
  'image/webp',
  'image/heic',
  'image/heif',
]);
const MAX_RAW_FILE_BYTES = 15 * 1024 * 1024;
const MAX_DIMENSION_PX = 720;

function estimateDataUrlKb(dataUrl: string): number {
  const base64 = dataUrl.split(',')[1] || '';
  return Math.max(1, Math.round((base64.length * 3) / 4 / 1024));
}

function compressCanvasToJpeg(source: HTMLVideoElement | HTMLImageElement, srcW: number, srcH: number): string {
  const scale = Math.min(1, MAX_DIMENSION_PX / Math.max(srcW, srcH, 1));
  const targetW = Math.max(1, Math.round(srcW * scale));
  const targetH = Math.max(1, Math.round(srcH * scale));
  const canvas = document.createElement('canvas');
  canvas.width = targetW;
  canvas.height = targetH;
  const ctx = canvas.getContext('2d');
  if (!ctx) {
    throw new Error('Could not initialize image compression canvas.');
  }
  ctx.fillStyle = '#FFFFFF';
  ctx.fillRect(0, 0, targetW, targetH);
  ctx.drawImage(source, 0, 0, targetW, targetH);
  const out = canvas.toDataURL('image/jpeg', 0.72);
  if (!out.startsWith('data:image/jpeg;base64,')) {
    throw new Error('Unsupported compressed image output.');
  }
  return out;
}

export const GrowthPhotoCaptureCard: React.FC<GrowthPhotoCaptureCardProps> = ({
  child,
  latestRecord,
  photos,
  onAddPhoto,
  onDeletePhoto,
}) => {
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const [cameraActive, setCameraActive] = useState(false);
  const [cameraBusy, setCameraBusy] = useState(false);
  const [captureError, setCaptureError] = useState<string | null>(null);
  const [showGuide, setShowGuide] = useState(true);

  const [draftDataUrl, setDraftDataUrl] = useState<string | null>(null);
  const [draftSource, setDraftSource] = useState<'camera' | 'upload'>('upload');
  const [ageMonths, setAgeMonths] = useState<string>(String(latestRecord?.ageMonths ?? child.ageMonths));
  const [weightKg, setWeightKg] = useState<string>(latestRecord ? String(latestRecord.weightKg) : '');
  const [heightCm, setHeightCm] = useState<string>(latestRecord ? String(latestRecord.heightCm) : '');
  const [notes, setNotes] = useState<string>('');
  const [matGuideChecked, setMatGuideChecked] = useState<boolean>(true);
  const [saveNotice, setSaveNotice] = useState<string | null>(null);

  const [pendingDeleteId, setPendingDeleteId] = useState<string | null>(null);
  const [lightboxIndex, setLightboxIndex] = useState<number | null>(null);

  const stopCameraStream = () => {
    if (streamRef.current) {
      streamRef.current.getTracks().forEach((track) => track.stop());
      streamRef.current = null;
    }
    if (videoRef.current) {
      videoRef.current.srcObject = null;
    }
    setCameraActive(false);
  };

  useEffect(() => {
    stopCameraStream();
    setDraftDataUrl(null);
    setCaptureError(null);
    setSaveNotice(null);
    setPendingDeleteId(null);
    setLightboxIndex(null);
    setAgeMonths(String(latestRecord?.ageMonths ?? child.ageMonths));
    setWeightKg(latestRecord ? String(latestRecord.weightKg) : '');
    setHeightCm(latestRecord ? String(latestRecord.heightCm) : '');
    setNotes('');
  }, [child.id, latestRecord?.ageMonths, latestRecord?.weightKg, latestRecord?.heightCm, child.ageMonths]);

  useEffect(() => {
    return () => {
      if (streamRef.current) {
        streamRef.current.getTracks().forEach((track) => track.stop());
        streamRef.current = null;
      }
    };
  }, []);

  const handleOpenCamera = async () => {
    setCaptureError(null);
    setSaveNotice(null);
    if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) {
      setCaptureError('Live camera is unavailable in this browser. Use "Upload Mat Photo" instead.');
      return;
    }
    setCameraBusy(true);
    try {
      stopCameraStream();
      const stream = await navigator.mediaDevices.getUserMedia({
        video: {
          facingMode: { ideal: 'environment' },
          width: { ideal: 1280 },
          height: { ideal: 960 },
        },
        audio: false,
      });
      streamRef.current = stream;
      setCameraActive(true);
      setDraftDataUrl(null);
      window.requestAnimationFrame(() => {
        if (videoRef.current) {
          videoRef.current.srcObject = stream;
          videoRef.current.play().catch(() => undefined);
        }
      });
    } catch {
      setCaptureError(
        'Camera permission was denied or no camera device was found. Please use "Upload Mat Photo" to attach an infant mat photo.'
      );
      stopCameraStream();
    } finally {
      setCameraBusy(false);
    }
  };

  const handleSnapFromCamera = () => {
    setCaptureError(null);
    const video = videoRef.current;
    if (!video || video.videoWidth === 0 || video.videoHeight === 0) {
      setCaptureError('Camera preview is still warming up. Try snapping again in a moment.');
      return;
    }
    try {
      const compressed = compressCanvasToJpeg(video, video.videoWidth, video.videoHeight);
      setDraftDataUrl(compressed);
      setDraftSource('camera');
      stopCameraStream();
    } catch (err) {
      setCaptureError(err instanceof Error ? err.message : 'Unable to capture frame.');
    }
  };

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    setCaptureError(null);
    setSaveNotice(null);
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;

    if (!file.type.startsWith('image/') && !ALLOWED_IMAGE_MIME.has(file.type)) {
      setCaptureError('Please select a valid image file (JPEG, PNG, or WebP).');
      return;
    }
    if (file.size > MAX_RAW_FILE_BYTES) {
      setCaptureError('Image is larger than 15 MB. Please choose a smaller photo.');
      return;
    }

    const objectUrl = URL.createObjectURL(file);
    const img = new Image();
    img.onload = () => {
      try {
        const compressed = compressCanvasToJpeg(img, img.naturalWidth, img.naturalHeight);
        stopCameraStream();
        setDraftDataUrl(compressed);
        setDraftSource('upload');
      } catch (err) {
        setCaptureError(err instanceof Error ? err.message : 'Could not process image.');
      } finally {
        URL.revokeObjectURL(objectUrl);
      }
    };
    img.onerror = () => {
      URL.revokeObjectURL(objectUrl);
      setCaptureError('Could not decode this image file. Try a standard JPEG or PNG photo.');
    };
    img.src = objectUrl;
  };

  const handleSavePhoto = (e: React.FormEvent) => {
    e.preventDefault();
    setCaptureError(null);
    setSaveNotice(null);

    if (!draftDataUrl) {
      setCaptureError('Snap or upload a measurement mat photo first.');
      return;
    }

    const ageVal = Number(ageMonths);
    if (!Number.isFinite(ageVal) || ageVal < 0 || ageVal > 72) {
      setCaptureError('Enter valid age in months (0–72).');
      return;
    }

    const wtVal = weightKg.trim() ? Number(weightKg) : undefined;
    const htVal = heightCm.trim() ? Number(heightCm) : undefined;

    if (wtVal !== undefined && (!Number.isFinite(wtVal) || wtVal < 1.5 || wtVal > 35)) {
      setCaptureError('Enter valid weight in kg (1.5–35) or leave blank.');
      return;
    }
    if (htVal !== undefined && (!Number.isFinite(htVal) || htVal < 40 || htVal > 130)) {
      setCaptureError('Enter valid length/height in cm (40–130) or leave blank.');
      return;
    }

    try {
      onAddPhoto({
        childId: child.id,
        capturedDate: formatLocalDate(),
        ageMonths: ageVal,
        weightKg: wtVal,
        heightCm: htVal,
        matGuideChecked,
        captureSource: draftSource,
        dataUrl: draftDataUrl,
        notes:
          notes.trim() ||
          `Monthly ${ageVal}-month measurement-mat check${htVal ? ` (${htVal.toFixed(1)} cm)` : ''}`,
      });
      setDraftDataUrl(null);
      setNotes('');
      setSaveNotice(`Saved ${ageVal}-month measurement-mat photo for ${child.name}.`);
    } catch (err) {
      setCaptureError(err instanceof Error ? err.message : 'Unable to save photo.');
    }
  };

  const activeLightboxPhoto =
    lightboxIndex !== null && photos[lightboxIndex] ? photos[lightboxIndex] : null;

  return (
    <section className="bg-white border border-[#CCDCE1] rounded-2xl p-6 space-y-5">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div className="flex items-start gap-3">
          <div className="w-11 h-11 rounded-xl bg-[#DCF4EE] border border-[#1C9B91]/40 flex items-center justify-center shrink-0 text-[#147971]">
            <Ruler className="w-5 h-5" />
          </div>
          <div>
            <h2 className="text-lg sm:text-xl font-extrabold text-[#122337]">
              Monthly Measurement-Mat Photo Studio ({child.name})
            </h2>
            <p className="text-xs sm:text-sm text-[#526270]">
              Snap or upload a monthly photo next to a standard 100 cm infant measurement mat to visually complement the WHO growth curves.
            </p>
          </div>
        </div>

        <button
          type="button"
          onClick={() => setShowGuide((v) => !v)}
          className="px-3.5 py-2 rounded-xl bg-[#F8F7F2] border border-[#CCDCE1] text-xs font-bold text-[#122337] cursor-pointer self-start sm:self-auto whitespace-nowrap"
        >
          {showGuide ? 'Hide Mat Guide' : 'Show Mat Guide'}
        </button>
      </div>

      {/* Main Studio Grid */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
        {/* Left: Camera Snap / Upload / Preview */}
        <div className="lg:col-span-7 space-y-4">
          <input
            ref={fileInputRef}
            type="file"
            accept="image/*"
            onChange={handleFileChange}
            className="hidden"
          />

          {/* Action Bar */}
          {!cameraActive && !draftDataUrl && (
            <div className="rounded-2xl border-2 border-dashed border-[#1C9B91]/50 bg-[#F8F7F2] p-6 text-center space-y-4">
              <div className="mx-auto w-12 h-12 rounded-2xl bg-[#DCF4EE] text-[#147971] flex items-center justify-center">
                <Camera className="w-6 h-6" />
              </div>
              <div className="space-y-1">
                <p className="text-sm font-extrabold text-[#122337]">
                  Add {child.name}&apos;s Monthly Measurement-Mat Photo
                </p>
                <p className="text-xs text-[#526270]">
                  Photos are resized &amp; compressed automatically in your browser (~50 KB JPEG) and stored privately on this device.
                </p>
              </div>
              <div className="flex flex-wrap items-center justify-center gap-3">
                <button
                  type="button"
                  disabled={cameraBusy}
                  onClick={handleOpenCamera}
                  className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-[#122337] hover:bg-[#1e3856] disabled:opacity-60 text-white text-xs font-bold cursor-pointer"
                >
                  <Camera className="w-4 h-4" />
                  {cameraBusy ? 'Starting Camera...' : 'Open Camera & Snap'}
                </button>
                <button
                  type="button"
                  onClick={() => fileInputRef.current?.click()}
                  className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-[#1C9B91] hover:bg-[#147971] text-white text-xs font-bold cursor-pointer"
                >
                  <Upload className="w-4 h-4" />
                  Upload Mat Photo
                </button>
              </div>
            </div>
          )}

          {/* Live Camera Viewfinder with Standard 100cm Mat Overlay */}
          {cameraActive && (
            <div className="rounded-2xl overflow-hidden border border-[#122337] bg-[#122337] space-y-3 p-3">
              <div className="relative rounded-xl overflow-hidden bg-black aspect-[4/3]">
                <video
                  ref={videoRef}
                  autoPlay
                  playsInline
                  muted
                  className="w-full h-full object-cover"
                />
                {/* Overhead Measurement Mat Alignment Guide Overlay */}
                <div className="pointer-events-none absolute inset-3 border-2 border-dashed border-[#E6B55C]/85 rounded-lg flex flex-col justify-between p-2">
                  <div className="flex items-center justify-between text-[11px] font-extrabold text-[#E6B55C] bg-[#122337]/75 px-2.5 py-1 rounded">
                    <span>0 cm Headboard — Align Crown Flat</span>
                    <span className="tabular-nums">Mat Top</span>
                  </div>
                  <div className="border-t border-dashed border-white/40 w-full" />
                  <div className="flex items-center justify-between text-[11px] font-extrabold text-[#DCF4EE] bg-[#122337]/75 px-2.5 py-1 rounded">
                    <span>Keep Knees Straight &amp; Heels Square</span>
                    <span className="tabular-nums">100 cm Mark</span>
                  </div>
                </div>
              </div>

              <div className="flex flex-wrap items-center justify-between gap-2">
                <button
                  type="button"
                  onClick={stopCameraStream}
                  className="px-4 py-2 rounded-xl bg-white/10 hover:bg-white/20 text-white text-xs font-bold cursor-pointer"
                >
                  Cancel Camera
                </button>
                <button
                  type="button"
                  onClick={handleSnapFromCamera}
                  className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-[#1C9B91] hover:bg-[#147971] text-white text-xs font-extrabold cursor-pointer"
                >
                  <Camera className="w-4 h-4" />
                  Snap Measurement Photo
                </button>
              </div>
            </div>
          )}

          {/* Compressed Preview & Metadata Tagging Form */}
          {draftDataUrl && (
            <form
              onSubmit={handleSavePhoto}
              className="rounded-2xl border border-[#1C9B91] bg-[#F8F7F2] p-4 space-y-4"
            >
              <div className="grid grid-cols-1 sm:grid-cols-12 gap-4 items-start">
                <div className="sm:col-span-5 space-y-2">
                  <div className="relative rounded-xl overflow-hidden border border-[#CCDCE1] bg-white aspect-[4/3]">
                    <img
                      src={draftDataUrl}
                      alt={`Measurement mat preview for ${child.name}`}
                      className="w-full h-full object-cover"
                    />
                  </div>
                  <div className="flex items-center justify-between text-[11px] font-bold text-[#526270] tabular-nums">
                    <span>Source: {draftSource === 'camera' ? 'Camera Snap' : 'Uploaded File'}</span>
                    <span>{estimateDataUrlKb(draftDataUrl)} KB JPEG</span>
                  </div>
                </div>

                <div className="sm:col-span-7 space-y-3">
                  <div className="grid grid-cols-3 gap-2.5">
                    <div>
                      <label className="block text-[11px] font-bold text-[#526270] mb-1">
                        Age (mo)
                      </label>
                      <input
                        type="number"
                        min={0}
                        max={72}
                        value={ageMonths}
                        onChange={(e) => setAgeMonths(e.target.value)}
                        className="w-full px-3 py-2 rounded-xl bg-white border border-[#CCDCE1] text-sm tabular-nums"
                      />
                    </div>
                    <div>
                      <label className="block text-[11px] font-bold text-[#526270] mb-1">
                        Weight (kg)
                      </label>
                      <input
                        type="number"
                        step="0.1"
                        value={weightKg}
                        onChange={(e) => setWeightKg(e.target.value)}
                        placeholder="Optional"
                        className="w-full px-3 py-2 rounded-xl bg-white border border-[#CCDCE1] text-sm tabular-nums"
                      />
                    </div>
                    <div>
                      <label className="block text-[11px] font-bold text-[#526270] mb-1">
                        Length (cm)
                      </label>
                      <input
                        type="number"
                        step="0.1"
                        value={heightCm}
                        onChange={(e) => setHeightCm(e.target.value)}
                        placeholder="Optional"
                        className="w-full px-3 py-2 rounded-xl bg-white border border-[#CCDCE1] text-sm tabular-nums"
                      />
                    </div>
                  </div>

                  <div>
                    <label className="block text-[11px] font-bold text-[#526270] mb-1">
                      Monthly Mat Observation Note
                    </label>
                    <input
                      type="text"
                      value={notes}
                      onChange={(e) => setNotes(e.target.value)}
                      placeholder="e.g. Crown flat at 0 cm, heels steady at 72 cm mark"
                      className="w-full px-3 py-2 rounded-xl bg-white border border-[#CCDCE1] text-sm"
                    />
                  </div>

                  <label className="flex items-center gap-2 text-xs font-semibold text-[#122337] cursor-pointer">
                    <input
                      type="checkbox"
                      checked={matGuideChecked}
                      onChange={(e) => setMatGuideChecked(e.target.checked)}
                      className="w-4 h-4 accent-[#1C9B91] cursor-pointer"
                    />
                    <span>Baby aligned flat along 0–100 cm measurement mat</span>
                  </label>

                  <div className="flex flex-wrap items-center gap-2 pt-1">
                    <button
                      type="submit"
                      className="px-4 py-2 rounded-xl bg-[#1C9B91] hover:bg-[#147971] text-white text-xs font-bold cursor-pointer"
                    >
                      Save Monthly Photo
                    </button>
                    <button
                      type="button"
                      onClick={() => setDraftDataUrl(null)}
                      className="px-3.5 py-2 rounded-xl bg-white border border-[#CCDCE1] text-xs font-bold text-[#526270] cursor-pointer"
                    >
                      Retake / Discard
                    </button>
                  </div>
                </div>
              </div>
            </form>
          )}

          {captureError && (
            <div className="p-3.5 rounded-xl bg-[#FFF5F3] border border-[#EE7869] text-xs font-bold text-[#B91C1C]">
              {captureError}
            </div>
          )}
          {saveNotice && (
            <div className="p-3.5 rounded-xl bg-[#DCF4EE] border border-[#1C9B91] text-xs font-bold text-[#147971]">
              {saveNotice}
            </div>
          )}
        </div>

        {/* Right: Visual Standard Measurement-Mat Guide */}
        {showGuide && (
          <div className="lg:col-span-5 rounded-2xl bg-[#F8F7F2] border border-[#CCDCE1] p-4 space-y-3">
            <div className="flex items-center justify-between">
              <p className="text-xs font-extrabold uppercase tracking-wide text-[#147971]">
                Standard Measurement Mat Guide
              </p>
              <span className="text-[11px] font-bold text-[#526270] tabular-nums">0–100 cm</span>
            </div>

            {/* Clean Visual Mat Diagram */}
            <div className="bg-white border border-[#CCDCE1] rounded-xl p-3">
              <svg
                viewBox="0 0 320 92"
                className="w-full h-auto"
                role="img"
                aria-label="Infant measurement mat alignment guide showing 0 cm headboard, straight posture, and heel stop"
              >
                <rect x="8" y="14" width="304" height="54" rx="8" fill="#DCF4EE" stroke="#1C9B91" strokeWidth="1.5" />
                <rect x="8" y="14" width="12" height="54" rx="3" fill="#122337" />
                <rect x="242" y="14" width="10" height="54" rx="2" fill="#E6B55C" />
                {/* Scale ticks */}
                {[30, 60, 90, 120, 150, 180, 210, 240, 270, 295].map((x) => (
                  <line key={x} x1={x} y1="58" x2={x} y2="68" stroke="#147971" strokeWidth="1.5" />
                ))}
                {/* Simplified Baby Alignment Silhouette */}
                <circle cx="44" cy="41" r="14" fill="#122337" fillOpacity="0.16" stroke="#122337" strokeWidth="1.5" />
                <rect x="60" y="30" width="96" height="22" rx="11" fill="#122337" fillOpacity="0.14" stroke="#122337" strokeWidth="1.5" />
                <line x1="156" y1="36" x2="236" y2="36" stroke="#122337" strokeWidth="5" strokeLinecap="round" strokeOpacity="0.35" />
                <line x1="156" y1="46" x2="236" y2="46" stroke="#122337" strokeWidth="5" strokeLinecap="round" strokeOpacity="0.35" />
                <text x="8" y="84" fontSize="9.5" fontWeight="700" fill="#122337">0 cm Headboard</text>
                <text x="115" y="84" fontSize="9.5" fontWeight="700" fill="#147971">Midline Flat</text>
                <text x="220" y="84" fontSize="9.5" fontWeight="700" fill="#9A6700">Heel Foot Stop</text>
              </svg>
            </div>

            <ol className="space-y-1.5 text-xs text-[#122337] list-decimal pl-4">
              <li>Lay the 100 cm measurement mat flat on a bright, firm floor.</li>
              <li>Remove bulky shoes/hats and gently touch baby&apos;s crown against the <strong>0 cm</strong> stop.</li>
              <li>Hold knees gently straight so both heels rest square against the foot marker.</li>
              <li>Hold the camera parallel directly overhead so mat markings stay distortion-free.</li>
            </ol>
          </div>
        )}
      </div>

      {/* Monthly Timeline Gallery */}
      <div className="pt-4 border-t border-[#E5EEF1] space-y-3">
        <div className="flex items-center justify-between gap-2">
          <h3 className="text-sm font-extrabold text-[#122337]">
            Monthly Visual Growth Timeline ({child.name})
          </h3>
          <span className="text-xs font-bold text-[#526270] tabular-nums">
            {photos.length} {photos.length === 1 ? 'photo' : 'photos'} saved
          </span>
        </div>

        {photos.length === 0 ? (
          <div className="rounded-xl bg-[#F8F7F2] border border-[#CCDCE1] p-5 text-xs text-[#526270]">
            No monthly measurement-mat photos saved for {child.name} yet. Snap or upload this month&apos;s photo above to start a side-by-side visual growth log.
          </div>
        ) : (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
            {photos.map((photo, idx) => (
              <div
                key={photo.id}
                className="rounded-xl border border-[#CCDCE1] bg-[#F8F7F2] overflow-hidden flex flex-col justify-between"
              >
                <button
                  type="button"
                  onClick={() => setLightboxIndex(idx)}
                  className="relative aspect-[4/3] w-full bg-white overflow-hidden group cursor-pointer text-left"
                >
                  <img
                    src={photo.dataUrl}
                    alt={`${child.name} at ${photo.ageMonths} months on measurement mat`}
                    className="w-full h-full object-cover group-hover:scale-[1.02] transition-transform"
                  />
                  <span className="absolute top-2.5 left-2.5 px-2.5 py-1 rounded-lg bg-[#122337]/85 text-white text-xs font-extrabold tabular-nums">
                    {photo.ageMonths} Months
                  </span>
                  <span className="absolute bottom-2.5 right-2.5 p-1.5 rounded-lg bg-white/90 text-[#122337] shadow-sm">
                    <Maximize2 className="w-3.5 h-3.5" />
                  </span>
                </button>

                <div className="p-3.5 space-y-2">
                  <div className="flex items-center justify-between gap-2 text-[11px] font-bold text-[#526270] tabular-nums">
                    <span>{photo.capturedDate}</span>
                    {photo.matGuideChecked && (
                      <span className="inline-flex items-center gap-1 text-[#147971]">
                        <CheckCircle2 className="w-3.5 h-3.5" />
                        Mat Checked
                      </span>
                    )}
                  </div>

                  {(photo.weightKg !== undefined || photo.heightCm !== undefined) && (
                    <div className="flex flex-wrap items-center gap-2 text-xs font-extrabold text-[#122337] tabular-nums">
                      {photo.weightKg !== undefined && (
                        <span className="px-2 py-0.5 rounded bg-white border border-[#CCDCE1]">
                          {photo.weightKg.toFixed(1)} kg
                        </span>
                      )}
                      {photo.heightCm !== undefined && (
                        <span className="px-2 py-0.5 rounded bg-white border border-[#CCDCE1]">
                          {photo.heightCm.toFixed(1)} cm
                        </span>
                      )}
                    </div>
                  )}

                  <p className="text-xs text-[#526270] line-clamp-2">{photo.notes}</p>

                  <div className="pt-1 flex items-center justify-between gap-2">
                    <button
                      type="button"
                      onClick={() => setLightboxIndex(idx)}
                      className="text-xs font-bold text-[#1C9B91] hover:underline cursor-pointer"
                    >
                      Inspect Full View
                    </button>

                    {pendingDeleteId === photo.id ? (
                      <div className="flex items-center gap-1.5">
                        <button
                          type="button"
                          onClick={() => {
                            onDeletePhoto(photo.id);
                            setPendingDeleteId(null);
                          }}
                          className="px-2 py-1 rounded bg-[#EE7869] text-white text-[11px] font-bold cursor-pointer"
                        >
                          Confirm
                        </button>
                        <button
                          type="button"
                          onClick={() => setPendingDeleteId(null)}
                          className="px-2 py-1 rounded bg-white border border-[#CCDCE1] text-[11px] font-bold text-[#526270] cursor-pointer"
                        >
                          Cancel
                        </button>
                      </div>
                    ) : (
                      <button
                        type="button"
                        onClick={() => setPendingDeleteId(photo.id)}
                        aria-label={`Delete ${photo.ageMonths} month photo`}
                        className="inline-flex items-center gap-1 text-[11px] font-bold text-[#B91C1C] hover:underline cursor-pointer"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                        Delete
                      </button>
                    )}
                  </div>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>

      {/* Lightbox Comparison Modal */}
      {activeLightboxPhoto && lightboxIndex !== null && (
        <div
          className="fixed inset-0 z-50 bg-[#122337]/85 flex items-center justify-center p-4"
          role="dialog"
          aria-modal="true"
          aria-label="Infant growth photo inspection"
        >
          <div className="bg-white rounded-2xl max-w-2xl w-full overflow-hidden border border-[#CCDCE1] shadow-xl">
            <div className="px-5 py-3.5 border-b border-[#E5EEF1] flex items-center justify-between gap-3">
              <div>
                <p className="text-sm font-extrabold text-[#122337] tabular-nums">
                  {child.name} · {activeLightboxPhoto.ageMonths} Months ({activeLightboxPhoto.capturedDate})
                </p>
                <p className="text-xs text-[#526270] tabular-nums">
                  {activeLightboxPhoto.weightKg !== undefined
                    ? `Weight: ${activeLightboxPhoto.weightKg.toFixed(1)} kg · `
                    : ''}
                  {activeLightboxPhoto.heightCm !== undefined
                    ? `Length: ${activeLightboxPhoto.heightCm.toFixed(1)} cm`
                    : ''}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setLightboxIndex(null)}
                aria-label="Close photo preview"
                className="p-2 rounded-xl bg-[#F8F7F2] border border-[#CCDCE1] text-[#122337] cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="bg-[#122337] max-h-[60vh] flex items-center justify-center">
              <img
                src={activeLightboxPhoto.dataUrl}
                alt={`${child.name} at ${activeLightboxPhoto.ageMonths} months`}
                className="max-h-[60vh] w-auto object-contain"
              />
            </div>

            <div className="p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3 bg-[#F8F7F2]">
              <p className="text-xs text-[#122337]">{activeLightboxPhoto.notes}</p>
              {photos.length > 1 && (
                <div className="flex items-center gap-2 shrink-0">
                  <button
                    type="button"
                    onClick={() =>
                      setLightboxIndex((lightboxIndex - 1 + photos.length) % photos.length)
                    }
                    className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg bg-white border border-[#CCDCE1] text-xs font-bold text-[#122337] cursor-pointer"
                  >
                    <ChevronLeft className="w-4 h-4" />
                    Prev
                  </button>
                  <button
                    type="button"
                    onClick={() => setLightboxIndex((lightboxIndex + 1) % photos.length)}
                    className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg bg-white border border-[#CCDCE1] text-xs font-bold text-[#122337] cursor-pointer"
                  >
                    Next
                    <ChevronRight className="w-4 h-4" />
                  </button>
                </div>
              )}
            </div>
          </div>
        </div>
      )}
    </section>
  );
};
