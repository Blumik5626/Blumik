
import React, { useState, useEffect, useCallback, useRef } from 'react';
import GameCanvas from './components/GameCanvas';
import { GameStatus } from './types';
import { getBallzCommentary } from './geminiService';

const App: React.FC = () => {
  const [status, setStatus] = useState<GameStatus>(GameStatus.MENU);
  const [score, setScore] = useState(0);
  const [highScore, setHighScore] = useState(0);
  const [commentary, setCommentary] = useState("Are you ready for the Ballz?");
  const [isLoadingCommentary, setIsLoadingCommentary] = useState(false);
  const [abilityCDs, setAbilityCDs] = useState({ dashCd: 0, blockCd: 0 });
  
  // Mobile trigger signals
  const [dashTrigger, setDashTrigger] = useState(0);
  const [blockTrigger, setBlockTrigger] = useState(0);
  
  // Joystick state
  const [joystick, setJoystick] = useState<{ active: boolean; base: { x: number; y: number }; knob: { x: number; y: number } }>({
    active: false,
    base: { x: 0, y: 0 },
    knob: { x: 0, y: 0 }
  });
  const [joystickVector, setJoystickVector] = useState({ x: 0, y: 0 });
  const JOYSTICK_RADIUS = 60;

  useEffect(() => {
    const saved = localStorage.getItem('ballz-highscore');
    if (saved) setHighScore(parseInt(saved, 10));
  }, []);

  const updateCommentary = useCallback(async (currentScore: number, event: 'milestone' | 'game_over') => {
    setIsLoadingCommentary(true);
    const msg = await getBallzCommentary(currentScore, event);
    setCommentary(msg);
    setIsLoadingCommentary(false);
  }, []);

  const handleScoreUpdate = useCallback((newScore: number) => {
    setScore(newScore);
    if (newScore > highScore) {
      setHighScore(newScore);
      localStorage.setItem('ballz-highscore', newScore.toString());
    }
    if (newScore > 0 && newScore % 10 === 0) {
      updateCommentary(newScore, 'milestone');
    }
    if (newScore === 20) {
      setCommentary("GATEKEEPER EVOLVED! ULTRA MODE!");
    }
  }, [highScore, updateCommentary]);

  const handleGameOver = useCallback((finalScore: number) => {
    setStatus(GameStatus.GAME_OVER);
    setJoystick({ active: false, base: { x: 0, y: 0 }, knob: { x: 0, y: 0 } });
    setJoystickVector({ x: 0, y: 0 });
    updateCommentary(finalScore, 'game_over');
  }, [updateCommentary]);

  const startGame = () => {
    setScore(0);
    setStatus(GameStatus.PLAYING);
    setCommentary("Collect them all!");
  };

  const handleTouchStart = (e: React.TouchEvent) => {
    if (status !== GameStatus.PLAYING) return;
    const touch = e.touches[0];
    if (touch.clientX < window.innerWidth / 2) {
      setJoystick({
        active: true,
        base: { x: touch.clientX, y: touch.clientY },
        knob: { x: touch.clientX, y: touch.clientY }
      });
    }
  };

  const handleTouchMove = (e: React.TouchEvent) => {
    if (!joystick.active || status !== GameStatus.PLAYING) return;
    const touch = e.touches[0];
    const dx = touch.clientX - joystick.base.x;
    const dy = touch.clientY - joystick.base.y;
    const distance = Math.sqrt(dx * dx + dy * dy);
    const limitedDist = Math.min(distance, JOYSTICK_RADIUS);
    const angle = Math.atan2(dy, dx);
    const knobX = joystick.base.x + Math.cos(angle) * limitedDist;
    const knobY = joystick.base.y + Math.sin(angle) * limitedDist;
    setJoystick(prev => ({ ...prev, knob: { x: knobX, y: knobY } }));
    setJoystickVector({
      x: (Math.cos(angle) * limitedDist) / JOYSTICK_RADIUS,
      y: (Math.sin(angle) * limitedDist) / JOYSTICK_RADIUS
    });
  };

  const handleTouchEnd = () => {
    setJoystick({ active: false, base: { x: 0, y: 0 }, knob: { x: 0, y: 0 } });
    setJoystickVector({ x: 0, y: 0 });
  };

  return (
    <div 
      className="relative w-screen h-screen overflow-hidden bg-slate-900 text-white select-none touch-none"
      onTouchStart={handleTouchStart}
      onTouchMove={handleTouchMove}
      onTouchEnd={handleTouchEnd}
    >
      {/* HUD */}
      {status === GameStatus.PLAYING && (
        <>
          <div className="absolute top-6 left-6 flex flex-col gap-1 z-10">
            <div className="text-4xl font-orbitron font-bold text-sky-400 drop-shadow-lg">
              {score} <span className="text-sm uppercase tracking-widest text-white opacity-60">Ballz</span>
            </div>
            <div className="text-xs uppercase tracking-widest text-slate-400 font-semibold">
              High Score: {highScore}
            </div>
            {score >= 20 && (
              <div className="mt-2 text-xs font-bold text-fuchsia-500 animate-pulse uppercase tracking-tighter">
                ULTRA MODE ACTIVE
              </div>
            )}
          </div>

          {/* Abilities HUD / Buttons */}
          <div className="absolute bottom-10 right-10 flex gap-6 z-50 pointer-events-auto">
            <button 
              onPointerDown={(e) => {
                e.stopPropagation();
                if (abilityCDs.dashCd === 0) setDashTrigger(Date.now());
              }}
              className={`w-20 h-20 rounded-full border-4 flex items-center justify-center font-orbitron relative overflow-hidden transition-transform active:scale-90 touch-none select-none ${abilityCDs.dashCd > 0 ? 'bg-slate-800 border-slate-700 opacity-60' : 'bg-sky-500/30 border-sky-400 shadow-[0_0_20px_rgba(56,189,248,0.6)]'}`}
            >
              <div className="flex flex-col items-center">
                <span className="text-sm font-bold">DASH</span>
                <span className="text-[10px] opacity-60 hidden md:block">SPACE</span>
              </div>
              {abilityCDs.dashCd > 0 && (
                <div className="absolute bottom-0 left-0 w-full bg-slate-600/50" style={{ height: `${abilityCDs.dashCd * 100}%` }} />
              )}
            </button>

            <button 
              onPointerDown={(e) => {
                e.stopPropagation();
                if (abilityCDs.blockCd === 0) setBlockTrigger(Date.now());
              }}
              className={`w-20 h-20 rounded-full border-4 flex items-center justify-center font-orbitron relative overflow-hidden transition-transform active:scale-90 touch-none select-none ${abilityCDs.blockCd > 0 ? 'bg-slate-800 border-slate-700 opacity-60' : 'bg-emerald-500/30 border-emerald-400 shadow-[0_0_20px_rgba(52,211,153,0.6)]'}`}
            >
              <div className="flex flex-col items-center">
                <span className="text-sm font-bold">BLOCK</span>
                <span className="text-[10px] opacity-60 hidden md:block">SHIFT</span>
              </div>
              {abilityCDs.blockCd > 0 && (
                <div className="absolute bottom-0 left-0 w-full bg-slate-600/50" style={{ height: `${abilityCDs.blockCd * 100}%` }} />
              )}
            </button>
          </div>
        </>
      )}

      {/* AI Commentary Bubble */}
      <div className={`absolute bottom-32 md:bottom-10 left-1/2 -translate-x-1/2 z-20 transition-all duration-500 transform ${status !== GameStatus.MENU ? 'scale-100 opacity-100' : 'scale-0 opacity-0'}`}>
        <div className="bg-slate-800/80 backdrop-blur-md border border-slate-700 px-6 py-3 rounded-full shadow-2xl flex items-center gap-3">
          <div className={`w-2 h-2 rounded-full animate-pulse ${score >= 20 ? 'bg-fuchsia-500' : 'bg-green-400'}`} />
          <p className="italic text-slate-200 text-xs md:text-base font-medium whitespace-nowrap">
            {isLoadingCommentary ? "AI thinking..." : `"${commentary}"`}
          </p>
        </div>
      </div>

      {/* Virtual Joystick UI */}
      {joystick.active && (
        <div className="absolute inset-0 z-40 pointer-events-none">
          <div className="absolute rounded-full border-2 border-sky-400/30 bg-sky-400/5"
            style={{ width: JOYSTICK_RADIUS * 2, height: JOYSTICK_RADIUS * 2, left: joystick.base.x - JOYSTICK_RADIUS, top: joystick.base.y - JOYSTICK_RADIUS }} />
          <div className="absolute rounded-full bg-sky-400 shadow-[0_0_15px_rgba(56,189,248,0.8)]"
            style={{ width: 40, height: 40, left: joystick.knob.x - 20, top: joystick.knob.y - 20 }} />
        </div>
      )}

      <GameCanvas 
        status={status} 
        joystickVector={joystickVector}
        onScoreUpdate={handleScoreUpdate} 
        onGameOver={handleGameOver}
        onAbilityUpdate={setAbilityCDs}
        mobileDashTrigger={dashTrigger}
        mobileBlockTrigger={blockTrigger}
      />

      {/* Overlays (Menu/GameOver) */}
      {status === GameStatus.MENU && (
        <div className="absolute inset-0 z-50 flex flex-col items-center justify-center bg-slate-950/80 backdrop-blur-sm">
          <h1 className="text-6xl md:text-8xl font-orbitron font-bold text-sky-400 mb-2 drop-shadow-[0_0_20px_rgba(56,189,248,0.5)]">BALLZ</h1>
          <p className="text-slate-400 tracking-[0.3em] uppercase text-sm mb-12">Collector Pro Edition</p>
          <button onClick={startGame} className="group relative px-10 py-4 bg-sky-500 hover:bg-sky-400 transition-all rounded-full font-orbitron font-bold text-xl overflow-hidden shadow-[0_0_30px_rgba(56,189,248,0.3)]">
            <span className="relative z-10">START GAME</span>
          </button>
          <div className="mt-12 text-slate-500 text-center text-sm px-6">
            <p className="font-bold text-white mb-2">ABILITIES:</p>
            <p className="mb-1">Tap buttons or use Space/Shift</p>
            <p>DASH: High speed lunge | BLOCK: Invincibility</p>
            <p className="mt-4 opacity-70">Reach 20 Ballz to unleash Ultra Mode...</p>
          </div>
        </div>
      )}

      {status === GameStatus.GAME_OVER && (
        <div className="absolute inset-0 z-50 flex flex-col items-center justify-center bg-red-950/40 backdrop-blur-md">
          <h2 className="text-5xl md:text-7xl font-orbitron font-bold text-red-500 mb-4">GAME OVER</h2>
          <p className="text-slate-200 text-xl mb-10">You gathered <span className="font-bold text-sky-400">{score}</span> Ballz</p>
          <button onClick={startGame} className="px-12 py-5 bg-white text-slate-900 rounded-full font-orbitron font-bold text-2xl hover:bg-slate-100 transition-all shadow-xl">TRY AGAIN</button>
        </div>
      )}
    </div>
  );
};

export default App;
