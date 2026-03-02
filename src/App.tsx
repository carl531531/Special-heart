/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useEffect, useRef, useState } from 'react';
import { Heart as HeartIcon, Github, Share2 } from 'lucide-react';

// --- Constants ---
const CANVAS_WIDTH = 840;
const CANVAS_HEIGHT = 680;
const CANVAS_CENTER_X = CANVAS_WIDTH / 2;
const CANVAS_CENTER_Y = CANVAS_HEIGHT / 2;
const IMAGE_ENLARGE = 11;
const HEART_COLOR = "#FF1E1E"; // More vibrant red
const GENERATE_FRAMES = 20;
const SPEED_DIVIDER = 5; 

// --- Math Functions ---

function heartFunction(t: number) {
  // Basic heart equation
  let x = 17 * (Math.pow(Math.sin(t), 3));
  let y = -(16 * Math.cos(t) - 5 * Math.cos(2 * t) - 2 * Math.cos(3 * t) - Math.cos(4 * t));

  // Enlarge and center
  x *= IMAGE_ENLARGE;
  y *= IMAGE_ENLARGE;
  x += CANVAS_CENTER_X;
  y += CANVAS_CENTER_Y;

  return { x: Math.floor(x), y: Math.floor(y) };
}

function scatterInside(x: number, y: number, beta = 0.15) {
  const ratioX = -beta * Math.log(Math.random());
  const ratioY = -beta * Math.log(Math.random());

  const dx = ratioX * (x - CANVAS_CENTER_X);
  const dy = ratioY * (y - CANVAS_CENTER_Y);

  return { x: x - dx, y: y - dy };
}

function shrink(x: number, y: number, ratio: number) {
  const force = -1 / Math.pow(Math.pow(x - CANVAS_CENTER_X, 2) + Math.pow(y - CANVAS_CENTER_Y, 2), 0.6);
  const dx = ratio * force * (x - CANVAS_CENTER_X);
  const dy = ratio * force * (y - CANVAS_CENTER_Y);
  return { x: x - dx, y: y - dy };
}

function curve(p: number) {
  return 2 * (2 * Math.sin(4 * p)) / (2 * Math.PI);
}

// --- Particle Generation Logic ---

interface Point {
  x: number;
  y: number;
  size: number;
}

class HeartGenerator {
  private points: { x: number; y: number }[] = [];
  private edgeDiffusionPoints: { x: number; y: number }[] = [];
  private centerDiffusionPoints: { x: number; y: number }[] = [];
  public allFrames: Point[][] = [];

  constructor() {
    this.build(1000);
    for (let frame = 0; frame < GENERATE_FRAMES; frame++) {
      this.calc(frame);
    }
  }

  private build(number: number) {
    // Heart outline
    for (let i = 0; i < number; i++) {
      const t = Math.random() * 2 * Math.PI;
      const { x, y } = heartFunction(t);
      this.points.push({ x, y });
    }

    // Edge diffusion
    this.points.forEach((p) => {
      for (let i = 0; i < 3; i++) {
        const { x, y } = scatterInside(p.x, p.y, 0.05);
        this.edgeDiffusionPoints.push({ x, y });
      }
    });

    // Center diffusion
    for (let i = 0; i < 5000; i++) {
      const p = this.points[Math.floor(Math.random() * this.points.length)];
      const { x, y } = scatterInside(p.x, p.y, 0.27);
      this.centerDiffusionPoints.push({ x, y });
    }
  }

  private calcPosition(x: number, y: number, ratio: number) {
    const force = 1 / Math.pow(Math.pow(x - CANVAS_CENTER_X, 2) + Math.pow(y - CANVAS_CENTER_Y, 2), 0.420);
    const dx = ratio * force * (x - CANVAS_CENTER_X) + (Math.random() * 2 - 1);
    const dy = ratio * force * (y - CANVAS_CENTER_Y) + (Math.random() * 2 - 1);
    return { x: x - dx, y: y - dy };
  }

  private calc(frame: number) {
    const ratio = 15 * curve((frame / 10) * Math.PI);
    const haloRadius = Math.floor(4 + 6 * (1 + curve((frame / 10) * Math.PI)));
    const haloNumber = Math.floor(1500 + 2000 * Math.pow(Math.abs(curve((frame / 10) * Math.PI)), 2));

    const framePoints: Point[] = [];

    // Halo
    for (let i = 0; i < haloNumber; i++) {
      const t = Math.random() * 2 * Math.PI;
      let { x, y } = heartFunction(t);
      ({ x, y } = shrink(x, y, haloRadius));
      
      x += (Math.random() * 120 - 60);
      y += (Math.random() * 120 - 60);
      const size = Math.random() < 0.33 ? 2 : 1;
      framePoints.push({ x, y, size });
    }

    // Outline
    this.points.forEach((p) => {
      const { x, y } = this.calcPosition(p.x, p.y, ratio);
      const size = Math.floor(Math.random() * 3) + 1;
      framePoints.push({ x, y, size });
    });

    // Edge diffusion
    this.edgeDiffusionPoints.forEach((p) => {
      const { x, y } = this.calcPosition(p.x, p.y, ratio);
      const size = Math.floor(Math.random() * 2) + 1;
      framePoints.push({ x, y, size });
    });

    // Center diffusion
    this.centerDiffusionPoints.forEach((p) => {
      const { x, y } = this.calcPosition(p.x, p.y, ratio);
      const size = Math.floor(Math.random() * 2) + 1;
      framePoints.push({ x, y, size });
    });

    this.allFrames[frame] = framePoints;
  }
}

export default function App() {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const [heart, setHeart] = useState<HeartGenerator | null>(null);
  const frameRef = useRef(0);

  useEffect(() => {
    // Initialize heart generator
    const generator = new HeartGenerator();
    setHeart(generator);
  }, []);

  useEffect(() => {
    if (!heart || !canvasRef.current) return;

    const canvas = canvasRef.current;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    let animationId: number;

    const render = () => {
      ctx.fillStyle = 'black';
      ctx.fillRect(0, 0, CANVAS_WIDTH, CANVAS_HEIGHT);

      // Slow down logic: only advance the heart frame every SPEED_DIVIDER animation frames
      const currentHeartFrame = Math.floor(frameRef.current / SPEED_DIVIDER) % GENERATE_FRAMES;
      const currentFramePoints = heart.allFrames[currentHeartFrame];
      
      ctx.fillStyle = HEART_COLOR;
      currentFramePoints.forEach((p) => {
        ctx.fillRect(p.x, p.y, p.size, p.size);
      });

      frameRef.current++;
      animationId = requestAnimationFrame(render);
    };

    render();

    return () => cancelAnimationFrame(animationId);
  }, [heart]);

  return (
    <div className="min-h-screen bg-[#050505] text-white font-sans flex flex-col items-center justify-center p-4 overflow-hidden relative">
      {/* Background Decorative Hearts */}
      <div className="absolute inset-0 overflow-hidden pointer-events-none opacity-20">
        {[...Array(6)].map((_, i) => (
          <div 
            key={i}
            className="absolute animate-float"
            style={{
              top: `${Math.random() * 100}%`,
              left: `${Math.random() * 100}%`,
              animationDelay: `${i * 0.7}s`,
              animationDuration: `${5 + Math.random() * 5}s`
            }}
          >
            <HeartIcon className="w-8 h-8 text-red-900 fill-red-900/20 blur-[1px]" />
          </div>
        ))}
      </div>

      {/* Header */}
      <div className="absolute top-8 left-8 flex items-center gap-3 z-20">
        <div className="w-10 h-10 rounded-full bg-red-600/20 flex items-center justify-center border border-red-600/30 shadow-[0_0_15px_rgba(220,38,38,0.3)]">
          <HeartIcon className="w-5 h-5 text-red-500 fill-red-500" />
        </div>
        <div>
          <h1 className="text-xl font-bold tracking-tight text-white/90">Victor's Heart</h1>
          <p className="text-[10px] text-white/40 font-mono uppercase tracking-[0.2em]">Pulse Engine v2.0</p>
        </div>
      </div>

      {/* Main Title & Message */}
      <div className="absolute top-16 md:top-24 flex flex-col items-center gap-6 z-20 text-center px-4">
        <div className="relative">
          <h2 className="text-6xl md:text-8xl font-black tracking-tighter text-transparent bg-clip-text bg-gradient-to-b from-white via-red-100 to-red-600 drop-shadow-[0_0_30px_rgba(255,0,0,0.4)] animate-pulse-subtle select-none">
            跳动的爱心
          </h2>
          <div className="absolute -inset-x-20 -top-10 h-40 bg-red-600/5 blur-[100px] rounded-full -z-10" />
        </div>
        
        <div className="px-8 py-3 rounded-2xl bg-white/5 border border-white/10 backdrop-blur-md shadow-2xl animate-float">
          <p className="text-2xl md:text-4xl font-bold tracking-wider text-white drop-shadow-lg flex items-center gap-3">
            <span className="text-red-500">祝</span>
            <span className="bg-gradient-to-r from-red-400 to-red-600 bg-clip-text text-transparent">Victor</span>
            <span className="text-red-500">开心快乐</span>
          </p>
        </div>
      </div>

      {/* Main Content */}
      <div className="relative group mt-32 md:mt-40 scale-90 md:scale-100">
        {/* Intense Glow Backdrop */}
        <div className="absolute -inset-20 bg-red-600/10 blur-[120px] rounded-full opacity-40 group-hover:opacity-60 transition-opacity duration-1000 animate-pulse-subtle" />
        
        <canvas
          ref={canvasRef}
          width={CANVAS_WIDTH}
          height={CANVAS_HEIGHT}
          className="max-w-full h-auto rounded-3xl shadow-[0_0_80px_rgba(255,0,0,0.15)] border border-white/10 bg-black/40 backdrop-blur-sm"
          id="heart-canvas"
        />

        {/* Floating Labels */}
        <div className="absolute bottom-12 left-12 hidden md:block">
          <div className="flex flex-col gap-1">
            <span className="text-[10px] text-white/30 uppercase tracking-widest font-bold">Equation</span>
            <span className="text-sm font-mono text-red-500/60 italic font-medium">x = 17sin³(t)</span>
          </div>
        </div>
        
        <div className="absolute bottom-12 right-12 text-right hidden md:block">
          <div className="flex flex-col gap-1">
            <span className="text-[10px] text-white/30 uppercase tracking-widest font-bold">System</span>
            <span className="text-sm font-mono text-red-500 flex items-center justify-end gap-2 font-medium">
              <span className="w-2 h-2 rounded-full bg-red-500 animate-pulse shadow-[0_0_8px_rgba(239,68,68,0.8)]" />
              STABLE PULSE
            </span>
          </div>
        </div>
      </div>

      {/* Footer Controls */}
      <div className="mt-12 flex items-center gap-6">
        <button className="flex items-center gap-2 px-4 py-2 rounded-full border border-white/10 bg-white/5 hover:bg-white/10 transition-colors text-sm text-white/60">
          <Share2 className="w-4 h-4" />
          <span>Share Love</span>
        </button>
        <div className="h-4 w-[1px] bg-white/10" />
        <a 
          href="https://github.com" 
          target="_blank" 
          rel="noopener noreferrer"
          className="text-white/40 hover:text-white/80 transition-colors"
        >
          <Github className="w-5 h-5" />
        </a>
      </div>

      {/* Background Text Accent */}
      <div className="fixed -bottom-20 -left-20 text-[20vw] font-bold text-white/[0.02] select-none pointer-events-none whitespace-nowrap uppercase italic">
        Heartbeat
      </div>
    </div>
  );
}
