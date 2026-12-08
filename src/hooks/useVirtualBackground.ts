import { useEffect, useRef, useState } from 'react';
import { SelfieSegmentation, Results } from '@mediapipe/selfie_segmentation';

export type BgEffect = 'none' | 'blur' | 'image';

export function useVirtualBackground() {
  const [effect, setEffect] = useState<BgEffect>('none');
  const [backgroundImageUrl, setBackgroundImageUrl] = useState<string>('https://images.unsplash.com/photo-1507525428034-b723cf961d3e?auto=format&fit=crop&w=1280&q=80'); // Default beach image
  const rawVideoRef = useRef<HTMLVideoElement | null>(null);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const bgImageRef = useRef<HTMLImageElement | null>(null);
  
  const segmenterRef = useRef<SelfieSegmentation | null>(null);
  const processorRef = useRef<number | null>(null);
  const streamRef = useRef<MediaStream | null>(null);

  useEffect(() => {
    // Preload background image
    const img = new Image();
    img.crossOrigin = 'anonymous';
    img.src = backgroundImageUrl;
    img.onload = () => {
      bgImageRef.current = img;
    };
  }, [backgroundImageUrl]);

  useEffect(() => {
    segmenterRef.current = new SelfieSegmentation({
      locateFile: (file) => {
        return `https://cdn.jsdelivr.net/npm/@mediapipe/selfie_segmentation/${file}`;
      }
    });

    segmenterRef.current.setOptions({
      modelSelection: 1, // 0 for general, 1 for landscape (faster)
    });

    segmenterRef.current.onResults(onResults);

    return () => {
      if (segmenterRef.current) {
        segmenterRef.current.close();
      }
    };
  }, []);

  const onResults = (results: Results) => {
    if (!canvasRef.current || !rawVideoRef.current) return;
    const canvas = canvasRef.current;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    // Save context
    ctx.save();
    
    // Clear canvas
    ctx.clearRect(0, 0, canvas.width, canvas.height);

    // Draw the segmentation mask
    ctx.drawImage(results.segmentationMask, 0, 0, canvas.width, canvas.height);

    // Draw the original video, only where the mask is visible
    ctx.globalCompositeOperation = 'source-in';
    ctx.drawImage(results.image, 0, 0, canvas.width, canvas.height);

    // Draw the background, only where the mask is NOT visible
    ctx.globalCompositeOperation = 'destination-over';
    
    if (effect === 'blur') {
      ctx.filter = 'blur(10px)';
      ctx.drawImage(results.image, 0, 0, canvas.width, canvas.height);
      ctx.filter = 'none';
    } else if (effect === 'image' && bgImageRef.current) {
      // Draw standard image over destination
      ctx.drawImage(bgImageRef.current, 0, 0, canvas.width, canvas.height);
    } else {
      // Fallback if none or error, draw plain background (or should we just draw raw image? actually none shouldn't process)
      ctx.drawImage(results.image, 0, 0, canvas.width, canvas.height);
    }
    
    ctx.restore();
  };

  const processVideo = async () => {
    if (!rawVideoRef.current || !segmenterRef.current || effect === 'none') return;
    
    // Only process if video is playing
    if (rawVideoRef.current.readyState >= 2) {
      await segmenterRef.current.send({ image: rawVideoRef.current });
    }
    processorRef.current = requestAnimationFrame(processVideo);
  };

  const applyEffectToStream = (rawStream: MediaStream, selectedEffect: BgEffect): MediaStream => {
    if (!rawVideoRef.current) {
      const video = document.createElement('video');
      video.autoplay = true;
      video.muted = true;
      video.playsInline = true;
      rawVideoRef.current = video;
    }
    
    if (!canvasRef.current) {
      const canvas = document.createElement('canvas');
      canvas.width = 640;
      canvas.height = 480;
      canvasRef.current = canvas;
    }

    setEffect(selectedEffect);

    // If 'none', we don't need to process the stream
    if (selectedEffect === 'none') {
      if (processorRef.current) {
        cancelAnimationFrame(processorRef.current);
        processorRef.current = null;
      }
      streamRef.current = rawStream;
      return rawStream;
    }

    // Set video source
    if (rawVideoRef.current.srcObject !== rawStream) {
      rawVideoRef.current.srcObject = rawStream;
      
      const videoTrack = rawStream.getVideoTracks()[0];
      if (videoTrack) {
        const settings = videoTrack.getSettings();
        canvasRef.current.width = settings.width || 640;
        canvasRef.current.height = settings.height || 480;
      }
      
      rawVideoRef.current.onloadeddata = () => {
        if (!processorRef.current) {
          processVideo();
        }
      };
    } else if (!processorRef.current) {
       processVideo();
    }

    // Capture the processed stream
    const processedStream = canvasRef.current.captureStream(30); // 30 FPS
    
    // Combine raw audio with processed video
    const finalStream = new MediaStream([
      ...rawStream.getAudioTracks(),
      ...processedStream.getVideoTracks()
    ]);
    
    streamRef.current = finalStream;
    return finalStream;
  };

  const stopProcessing = () => {
    if (processorRef.current) {
      cancelAnimationFrame(processorRef.current);
      processorRef.current = null;
    }
  };

  return {
    effect,
    setEffect,
    setBackgroundImageUrl,
    applyEffectToStream,
    stopProcessing
  };
}
