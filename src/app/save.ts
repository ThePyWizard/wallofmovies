export function download(blob: Blob, name: string) {
  const a = Object.assign(document.createElement('a'), { href: URL.createObjectURL(blob), download: name });
  document.body.append(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(a.href), 10_000);
}
const TYPES = ['video/mp4;codecs=avc1.640028', 'video/mp4', 'video/webm;codecs=vp9', 'video/webm'];
const type = () => typeof MediaRecorder === 'undefined' || !HTMLCanvasElement.prototype.captureStream ? undefined : TYPES.find((t) => MediaRecorder.isTypeSupported(t));
export const canRecord = () => !!type();

/** Records on the visitor's own device, so videos cost the site nothing. Resolves to null when cancelled. */
export function record(canvas: HTMLCanvasElement, seconds: number, frame: (t: number) => void, tell: (t: number, all: number) => void, signal: AbortSignal) {
  return new Promise<{ blob: Blob; ext: string } | null>((ok, no) => {
    const mime = type()!, bits: Blob[] = [];
    frame(0);
    const stream = canvas.captureStream(30), rec = new MediaRecorder(stream, { mimeType: mime, videoBitsPerSecond: 12_000_000 });
    let t = 0, last = performance.now(), raf = 0, said = -1;
    const step = (now: number) => {
      t += Math.max(0, Math.min(0.1, (now - last) / 1000)); last = now; frame(t);
      if (Math.floor(t) !== said) tell((said = Math.floor(t)), seconds);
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
