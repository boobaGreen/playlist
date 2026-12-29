import { useEffect, useImperativeHandle, useRef, useState, forwardRef } from 'react';
import { ExternalLink, AlertCircle, Pause, Play } from 'lucide-react';
import type { PlayerMode } from '../types';

export interface YouTubePlayerHandle {
  togglePlayPause: () => void;
}

interface YouTubePlayerProps {
  videoId: string;
  title: string;
  thumbnail: string;
  mode: PlayerMode;
  autoplay: boolean;
  onEnded: () => void;
  onPlayingChange?: (playing: boolean) => void;
}

interface YTPlayerInstance {
  loadVideoById: (id: string) => void;
  cueVideoById: (id: string) => void;
  playVideo: () => void;
  pauseVideo: () => void;
  getPlayerState: () => number;
  destroy: () => void;
}

declare global {
  interface Window {
    YT?: {
      Player: new (
        el: HTMLElement | string,
        opts: {
          host?: string;
          videoId?: string;
          playerVars?: Record<string, string | number>;
          events?: {
            onReady?: () => void;
            onStateChange?: (e: { data: number }) => void;
            onError?: (e: { data: number }) => void;
          };
        }
      ) => YTPlayerInstance;
      PlayerState: {
        ENDED: number;
        PLAYING: number;
        PAUSED: number;
      };
    };
    onYouTubeIframeAPIReady?: () => void;
  }
}

let apiPromise: Promise<void> | null = null;

function loadYouTubeAPI(): Promise<void> {
  if (window.YT?.Player) return Promise.resolve();
  if (apiPromise) return apiPromise;
  apiPromise = new Promise<void>((resolve) => {
    const prev = window.onYouTubeIframeAPIReady;
    window.onYouTubeIframeAPIReady = () => {
      prev?.();
      resolve();
    };
    const tag = document.createElement('script');
    tag.src = 'https://www.youtube.com/iframe_api';
    tag.async = true;
    document.head.appendChild(tag);
  });
  return apiPromise;
}

export const YouTubePlayer = forwardRef<YouTubePlayerHandle, YouTubePlayerProps>(
  function YouTubePlayer({ videoId, title, thumbnail, mode, autoplay, onEnded, onPlayingChange }, ref) {
    const mountRef = useRef<HTMLDivElement | null>(null);
    const playerRef = useRef<YTPlayerInstance | null>(null);
    const readyRef = useRef(false);
    const onEndedRef = useRef(onEnded);
    const onPlayingChangeRef = useRef(onPlayingChange);
    const autoplayRef = useRef(autoplay);
    const currentVideoRef = useRef(videoId);

    const [isPlaying, setIsPlaying] = useState(false);
    const [embedError, setEmbedError] = useState<number | null>(null);

    useEffect(() => {
      onEndedRef.current = onEnded;
      onPlayingChangeRef.current = onPlayingChange;
      autoplayRef.current = autoplay;
    }, [onEnded, onPlayingChange, autoplay]);

    useImperativeHandle(ref, () => ({
      togglePlayPause() {
        const player = playerRef.current;
        if (!player || !readyRef.current) return;
        const st = player.getPlayerState();
        if (st === 1) player.pauseVideo();
        else player.playVideo();
      },
    }));

    useEffect(() => {
      let cancelled = false;
      loadYouTubeAPI().then(() => {
        if (cancelled || !mountRef.current || !window.YT?.Player) return;
        playerRef.current = new window.YT.Player(mountRef.current, {
          host: 'https://www.youtube-nocookie.com',
          videoId: currentVideoRef.current,
          playerVars: {
            rel: 0,
            modestbranding: 1,
            playsinline: 1,
            color: 'white',
            iv_load_policy: 3,
          },
          events: {
            onReady: () => {
              readyRef.current = true;
            },
            onStateChange: (e) => {
              const playing = e.data === 1;
              setIsPlaying(playing);
              onPlayingChangeRef.current?.(playing);
              if (e.data === 1) setEmbedError(null);
              if (e.data === 0 && autoplayRef.current) {
                onEndedRef.current();
              }
            },
            onError: (e) => {
              setEmbedError(e.data);
              setIsPlaying(false);
              onPlayingChangeRef.current?.(false);
            },
          },
        });
      });

      return () => {
        cancelled = true;
        readyRef.current = false;
        playerRef.current?.destroy();
        playerRef.current = null;
      };
    }, []);

    useEffect(() => {
      if (currentVideoRef.current === videoId) return;
      currentVideoRef.current = videoId;
      setEmbedError(null);
      if (playerRef.current && readyRef.current) {
        if (autoplayRef.current) {
          playerRef.current.loadVideoById(videoId);
        } else {
          playerRef.current.cueVideoById(videoId);
        }
      }
    }, [videoId]);

    const handleToggle = () => {
      const player = playerRef.current;
      if (!player || !readyRef.current) return;
      if (isPlaying) player.pauseVideo();
      else player.playVideo();
    };

    return (
      <div className={`player-stage ${mode === 'vinyl' ? 'is-vinyl' : 'is-cinema'}`}>
        <div className="player-video-wrap">
          <div ref={mountRef} className="player-iframe-target" />
          {embedError !== null && (
            <div className="player-error-overlay">
              <AlertCircle size={26} />
              <p>Questo video non permette la riproduzione fuori da YouTube.</p>
              <a
                href={`https://www.youtube.com/watch?v=${videoId}`}
                target="_blank"
                rel="noreferrer"
                className="btn btn-primary"
              >
                <ExternalLink size={15} />
                Aprilo su YouTube
              </a>
            </div>
          )}
        </div>

        {mode === 'vinyl' && (
          <div className="vinyl-panel">
            <div className={`vinyl-disc-wrap ${isPlaying ? 'spinning' : ''}`}>
              <div className="vinyl-disc">
                <div className="vinyl-grooves" />
                <div className="vinyl-label">
                  <img src={thumbnail} alt={title} />
                  <span className="vinyl-spindle" />
                </div>
              </div>
              <div className={`vinyl-arm ${isPlaying ? 'playing' : ''}`} />
            </div>
            <div className="vinyl-controls">
              <button
                type="button"
                className="vinyl-play-btn"
                onClick={handleToggle}
                aria-label={isPlaying ? 'Metti in pausa' : 'Riproduci'}
              >
                {isPlaying ? <Pause size={20} /> : <Play size={20} />}
                <span>{isPlaying ? 'In ascolto' : 'Metti la puntina'}</span>
              </button>
              <p className="vinyl-hint">🎧 L’audio arriva dal player YouTube qui sotto</p>
            </div>
          </div>
        )}
      </div>
    );
  }
);
