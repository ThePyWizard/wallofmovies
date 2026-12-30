export function download(blob: Blob, name: string) {
  const a = Object.assign(document.createElement('a'), { href: URL.createObjectURL(blob), download: name });
  document.body.append(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(a.href), 10_000);
}
const TYPES = ['video/mp4;codecs=avc1.640028', 'video/mp4', 'video/webm;codecs=vp9', 'video/webm'];
const type = () => typeof MediaRecorder === 'undefined' || !HTMLCanvasElement.prototype.captureStream ? undefined : TYPES.find((t) => MediaRecorder.isTypeSupported(t));
export const canRecord = () => typeof VideoEncoder !== 'undefined' || !!type();

export type Made = { blob: Blob; ext: string } | null;
type Frame = (t: number) => void;
const FPS = 30, BITS = 12_000_000;

/**
 * Makes the video on the visitor's own device, so videos cost the site nothing. Resolves to null when cancelled.
 * Every frame is drawn and encoded in turn, so a slow device takes longer but never skips one.
 * Browsers that can't encode this way film the canvas live instead.
 */
export async function record(canvas: HTMLCanvasElement, seconds: number, frame: Frame, signal: AbortSignal): Promise<Made> {
  if (typeof VideoEncoder !== 'undefined') {
    try { const made = await encode(canvas, seconds, frame, signal); if (made !== undefined) return made; }
    catch (e) { console.warn('Making the video frame by frame failed, so filming it live.', e); }
    if (signal.aborted) return null;
  }
  return film(canvas, seconds, frame, signal);
}

/** Lets the page draw and respond to taps. Unlike a timer or animation frame, this keeps its pace in a background tab. */
const breathe = () => new Promise<void>((ok) => { const { port1, port2 } = new MessageChannel(); port1.onmessage = () => { port1.close(); ok(); }; port2.postMessage(0); });

async function encode(canvas: HTMLCanvasElement, seconds: number, frame: Frame, signal: AbortSignal): Promise<Made | undefined> {
  const { BufferTarget, CanvasSource, canEncodeVideo, Mp4OutputFormat, Output } = await import('mediabunny');
  if (!(await canEncodeVideo('avc', { width: canvas.width, height: canvas.height, bitrate: BITS, frameRate: FPS }))) return undefined;
  const target = new BufferTarget(), out = new Output({ format: new Mp4OutputFormat({ fastStart: 'in-memory' }), target }), source = new CanvasSource(canvas, { codec: 'avc', bitrate: BITS });
  out.addVideoTrack(source, { frameRate: FPS });
  try {
    await out.start();
    for (let i = 0, n = Math.round(seconds * FPS); i < n; i++) {
      if (signal.aborted) { await out.cancel(); return null; }
      frame(i / FPS);
      await source.add(i / FPS, 1 / FPS);
      await breathe();
    }
    await out.finalize();
  } catch (e) { await out.cancel().catch(() => {}); throw e; }
  return signal.aborted ? null : { blob: new Blob([target.buffer!], { type: 'video/mp4' }), ext: 'mp4' };
}

function film(canvas: HTMLCanvasElement, seconds: number, frame: Frame, signal: AbortSignal) {
  return new Promise<Made>((ok, no) => {
    const mime = type(), bits: Blob[] = [];
    if (!mime) return no(new Error('this browser can\'t make videos'));
    frame(0);
    const stream = canvas.captureStream(FPS), rec = new MediaRecorder(stream, { mimeType: mime, videoBitsPerSecond: BITS });
    let t = 0, last = performance.now(), raf = 0;
    const step = (now: number) => {
      t += Math.max(0, Math.min(0.1, (now - last) / 1000)); last = now; frame(t);
      if (t >= seconds) rec.stop(); else raf = requestAnimationFrame(step);
    };
    // a hidden tab stops drawing, so pause instead of recording a frozen picture
    const hide = () => { if (rec.state !== 'inactive') { if (document.hidden) rec.pause(); else { last = performance.now(); rec.resume(); } } };
    const abort = () => rec.state !== 'inactive' && rec.stop();
    const tidy = () => { cancelAnimationFrame(raf); document.removeEventListener('visibilitychange', hide); signal.removeEventListener('abort', abort); stream.getTracks().forEach((s) => s.stop()); };
    rec.ondataavailable = (e) => { if (e.data.size) bits.push(e.data); };
    rec.onstop = () => { tidy(); ok(signal.aborted ? null : { blob: new Blob(bits, { type: mime.split(';')[0] }), ext: mime.includes('mp4') ? 'mp4' : 'webm' }); };
    rec.onerror = () => { tidy(); no(new Error('recording failed')); };
    document.addEventListener('visibilitychange', hide); signal.addEventListener('abort', abort);
    rec.start(500); raf = requestAnimationFrame(step);
  });
}

const phone = () => matchMedia('(pointer: coarse)').matches;
/**
 * Hands a finished file to Instagram. Websites can't post there directly, so phones get their share menu
 * (which lists Instagram) and computers get the download plus Instagram in a new tab.
 */
export async function toInstagram(file: File): Promise<'shared' | 'closed' | 'opened'> {
  if (phone() && navigator.canShare?.({ files: [file] })) {
    try { await navigator.share({ files: [file] }); return 'shared'; }
    catch (e) { if ((e as Error).name === 'AbortError') return 'closed'; }
  }
  window.open('https://www.instagram.com/', '_blank', 'noopener');
  download(file, file.name);
  return 'opened';
}
