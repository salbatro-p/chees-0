import {useEffect, useRef, useState} from 'react';
import type {ReactNode} from 'react';
import {useAppearance} from './appearance.tsx';
import type {BoardView, createBoardRenderer} from './board-renderer.ts';
import './board-surface.css';

type Renderer = Awaited<ReturnType<typeof createBoardRenderer>>;
type Presentation = 'loading' | 'ready' | 'fallback';

function BoardDisplay({
  animate, children, enabled, flipped, label, move, pieces,
}: BoardView & {children: ReactNode; enabled: boolean; label: string}) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const rendererRef = useRef<Renderer | null>(null);
  const [status, setStatus] = useState<Presentation>('loading');
  const reducedMotion = useRef<MediaQueryList | null>(null);
  const latest = useRef<BoardView>({animate, flipped, move, pieces});
  useEffect(() => {
    latest.current = {animate, flipped, move, pieces};
    rendererRef.current?.update({...latest.current, animate: animate && !reducedMotion.current?.matches});
  }, [animate, flipped, move, pieces]);

  useEffect(() => {
    if (!enabled) {
      setStatus('loading');
      return;
    }
    const canvas = canvasRef.current!;
    const abort = new AbortController();
    const motion = matchMedia('(prefers-reduced-motion: reduce)');
    reducedMotion.current = motion;
    let observer: ResizeObserver | undefined;
    const refresh = () => rendererRef.current?.update({...latest.current, animate: latest.current.animate && !motion.matches});
    const stop = () => {
      observer?.disconnect();
      motion.removeEventListener('change', refresh);
      rendererRef.current?.dispose();
      rendererRef.current = null;
    };
    const fallback = () => {
      if (abort.signal.aborted) return;
      abort.abort();
      stop();
      setStatus('fallback');
    };
    const timeout = window.setTimeout(fallback, 8000);
    void import('./board-renderer.ts').then(async ({createBoardRenderer}) => {
      abort.signal.throwIfAborted();
      const renderer = await createBoardRenderer(canvas, abort.signal, fallback);
      if (abort.signal.aborted) {renderer.dispose(); return;}
      rendererRef.current = renderer;
      renderer.resize(canvas.clientWidth);
      refresh();
      if (abort.signal.aborted) return;
      observer = new ResizeObserver(([size]) => {
        if (size && size.contentRect.width > 0) renderer.resize(size.contentRect.width);
      });
      observer.observe(canvas);
      motion.addEventListener('change', refresh);
      setStatus('ready');
    }).catch(fallback).finally(() => window.clearTimeout(timeout));
    return () => {
      window.clearTimeout(timeout);
      abort.abort();
      stop();
    };
  }, [enabled]);

  return <>
    <div className="board" data-renderer={enabled && status === 'ready' ? '3d' : '2d'} dir="ltr" aria-label={label}>
      {children}
      {enabled && <canvas ref={canvasRef} className="physical-pieces" aria-hidden="true" />}
    </div>
    {enabled && <div className="board-renderer-status" role="status">
      {status === 'loading' && 'جارٍ تجهيز العرض الثلاثي الأبعاد…'}
      {status === 'fallback' && 'العرض الثلاثي الأبعاد غير متاح الآن. الرقعة الثنائية جاهزة للعب.'}
    </div>}
  </>;
}

export function BoardSurface(props: Omit<BoardView, 'animate'> & {label: string; children: ReactNode}) {
  const {prefs} = useAppearance();
  const use3d = prefs.board === '3d' && prefs.theme !== 'contrast';
  // Keep the interactive grid mounted across display changes to preserve focus and square identity.
  return <>
    <BoardDisplay {...props} enabled={use3d}
      animate={prefs.motion !== 'off' && prefs.theme !== 'tournament'} />
    {prefs.board === '3d' && prefs.theme === 'contrast' &&
      <div className="board-renderer-status" role="status">يستخدم وضع التباين العالي الرقعة الثنائية.</div>}
  </>;
}
