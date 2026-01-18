
import React, { useEffect, useRef, useState, useCallback } from 'react';
import { GameStatus, Token, Obstacle, Player, Gatekeeper, Projectile } from '../types';

interface GameCanvasProps {
  status: GameStatus;
  joystickVector: { x: number; y: number };
  onScoreUpdate: (score: number) => void;
  onGameOver: (finalScore: number) => void;
  onAbilityUpdate: (abilities: { dashCd: number, blockCd: number }) => void;
  mobileDashTrigger?: number;
  mobileBlockTrigger?: number;
}

const GameCanvas: React.FC<GameCanvasProps> = ({ 
  status, 
  joystickVector, 
  onScoreUpdate, 
  onGameOver, 
  onAbilityUpdate,
  mobileDashTrigger = 0,
  mobileBlockTrigger = 0
}) => {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const [player, setPlayer] = useState<Player>({ 
    x: 0, y: 0, radius: 20, color: '#38bdf8', score: 0, 
    lastDash: 0, lastBlock: 0, isBlocking: false, isDashing: false 
  });
  const [tokens, setTokens] = useState<Token[]>([]);
  const [obstacles, setObstacles] = useState<Obstacle[]>([]);
  const [gatekeeper, setGatekeeper] = useState<Gatekeeper | null>(null);
  const [projectiles, setProjectiles] = useState<Projectile[]>([]);
  
  const requestRef = useRef<number>();
  const keysPressed = useRef<{ [key: string]: boolean }>({});
  const lastProcessedDash = useRef(0);
  const lastProcessedBlock = useRef(0);

  const SPAWN_MARGIN = 50;
  const NORMAL_GATEKEEPER_SPEED = 1.8;
  const ULTRA_GATEKEEPER_SPEED = 3.2; 
  const PROJECTILE_SPEED = 7.5;
  const NORMAL_FIRE_RATE_MS = 2500;
  const ULTRA_FIRE_RATE_MS = 1400; 
  
  const PLAYER_DASH_CD = 15000;
  const PLAYER_BLOCK_CD = 15000;
  const GATEKEEPER_DASH_CD = 10000;
  const PLAYER_DASH_DURATION = 200;
  const PLAYER_BLOCK_DURATION = 1500;
  const PLAYER_DASH_SPEED = 45; 

  const initGame = useCallback(() => {
    if (!canvasRef.current) return;
    const canvas = canvasRef.current;
    
    setPlayer({
      x: canvas.width / 2,
      y: canvas.height / 2,
      radius: 18,
      color: '#38bdf8',
      score: 0,
      lastDash: 0,
      lastBlock: 0,
      isBlocking: false,
      isDashing: false
    });

    const initialTokens: Token[] = Array.from({ length: 10 }).map((_, i) => ({
      id: `token-${i}-${Date.now()}`,
      x: Math.random() * (canvas.width - 2 * SPAWN_MARGIN) + SPAWN_MARGIN,
      y: Math.random() * (canvas.height - 2 * SPAWN_MARGIN) + SPAWN_MARGIN,
      radius: 25,
      color: '#facc15',
      pulse: 0,
      rotation: Math.random() * Math.PI * 2
    }));

    setTokens(initialTokens);
    setObstacles([]);
    setProjectiles([]);
    setGatekeeper({
      x: 100,
      y: 100,
      radius: 32,
      color: '#ef4444',
      vx: 0,
      vy: 0,
      lastFired: Date.now(),
      isUltra: false,
      lastDash: Date.now(),
      isDashing: false
    });

    lastProcessedDash.current = mobileDashTrigger;
    lastProcessedBlock.current = mobileBlockTrigger;
  }, []);

  useEffect(() => {
    if (status === GameStatus.PLAYING) {
      initGame();
    }
  }, [status, initGame]);

  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => { keysPressed.current[e.key.toLowerCase()] = true; };
    const handleKeyUp = (e: KeyboardEvent) => { keysPressed.current[e.key.toLowerCase()] = false; };
    window.addEventListener('keydown', handleKeyDown);
    window.addEventListener('keyup', handleKeyUp);
    return () => {
      window.removeEventListener('keydown', handleKeyDown);
      window.removeEventListener('keyup', handleKeyUp);
    };
  }, []);

  const update = useCallback(() => {
    if (status !== GameStatus.PLAYING || !canvasRef.current || !gatekeeper) return;

    const canvas = canvasRef.current;
    const now = Date.now();
    const width = canvas.width;
    const height = canvas.height;

    // Ability cooldown updates for UI
    onAbilityUpdate({
      dashCd: Math.max(0, (player.lastDash + PLAYER_DASH_CD - now) / PLAYER_DASH_CD),
      blockCd: Math.max(0, (player.lastBlock + PLAYER_BLOCK_CD - now) / PLAYER_BLOCK_CD)
    });

    // 1. Player Movement & Abilities (Keeps Wrapping)
    setPlayer(prev => {
      let dx = 0;
      let dy = 0;
      if (keysPressed.current['w'] || keysPressed.current['arrowup']) dy -= 1;
      if (keysPressed.current['s'] || keysPressed.current['arrowdown']) dy += 1;
      if (keysPressed.current['a'] || keysPressed.current['arrowleft']) dx -= 1;
      if (keysPressed.current['d'] || keysPressed.current['arrowright']) dx += 1;

      dx += joystickVector.x;
      dy += joystickVector.y;

      let isDashing = prev.isDashing;
      let lastDash = prev.lastDash;
      const isMobileDash = mobileDashTrigger > lastProcessedDash.current;
      if ((keysPressed.current[' '] || isMobileDash) && now - lastDash > PLAYER_DASH_CD) {
        isDashing = true;
        lastDash = now;
      }
      if (isMobileDash) lastProcessedDash.current = mobileDashTrigger;

      if (isDashing && now - lastDash > PLAYER_DASH_DURATION) {
        isDashing = false;
      }

      let isBlocking = prev.isBlocking;
      let lastBlock = prev.lastBlock;
      const isMobileBlock = mobileBlockTrigger > lastProcessedBlock.current;
      if ((keysPressed.current['shift'] || isMobileBlock) && now - lastBlock > PLAYER_BLOCK_CD) {
        isBlocking = true;
        lastBlock = now;
      }
      if (isMobileBlock) lastProcessedBlock.current = mobileBlockTrigger;

      if (isBlocking && now - lastBlock > PLAYER_BLOCK_DURATION) {
        isBlocking = false;
      }

      const currentSpeed = isDashing ? PLAYER_DASH_SPEED : 5;

      if (dx !== 0 || dy !== 0) {
        const mag = Math.sqrt(dx * dx + dy * dy);
        dx = (dx / mag) * currentSpeed;
        dy = (dy / mag) * currentSpeed;
      }

      let nx = prev.x + dx;
      let ny = prev.y + dy;
      
      if (nx < 0) nx += width;
      else if (nx > width) nx -= width;
      if (ny < 0) ny += height;
      else if (ny > height) ny -= height;

      return { ...prev, x: nx, y: ny, isDashing, lastDash, isBlocking, lastBlock };
    });

    // 2. Tokens
    setTokens(prevTokens => {
      const remaining = prevTokens.filter(t => {
        const dx = player.x - t.x;
        const dy = player.y - t.y;
        const dist = Math.sqrt(dx * dx + dy * dy);
        const colliding = dist < player.radius + t.radius;
        if (colliding) {
          onScoreUpdate(player.score + 1);
          setPlayer(p => ({ ...p, score: p.score + 1 }));
        }
        return !colliding;
      });

      if (remaining.length < 10) {
        remaining.push({
          id: `token-${Date.now()}-${Math.random()}`,
          x: Math.random() * (canvas.width - 2 * SPAWN_MARGIN) + SPAWN_MARGIN,
          y: Math.random() * (canvas.height - 2 * SPAWN_MARGIN) + SPAWN_MARGIN,
          radius: 25,
          color: '#facc15', pulse: 0, rotation: Math.random() * Math.PI * 2
        });
      }
      return remaining.map(t => ({ ...t, pulse: t.pulse + 0.05, rotation: t.rotation + 0.02 }));
    });

    // 3. Gatekeeper AI (Disabled Wrapping)
    setGatekeeper(prev => {
      if (!prev) return null;
      const isUltra = player.score >= 20;
      let currentSpeed = isUltra ? ULTRA_GATEKEEPER_SPEED : NORMAL_GATEKEEPER_SPEED;
      const fireRate = isUltra ? ULTRA_FIRE_RATE_MS : NORMAL_FIRE_RATE_MS;

      let isGatekeeperDashing = prev.isDashing;
      let lastGatekeeperDash = prev.lastDash;
      let dashTarget = prev.dashTarget;

      if (isUltra && now - lastGatekeeperDash > GATEKEEPER_DASH_CD) {
        isGatekeeperDashing = true;
        lastGatekeeperDash = now;
        dashTarget = { x: player.x, y: player.y };
      }

      if (isGatekeeperDashing) {
        currentSpeed = 12; 
        if (now - lastGatekeeperDash > 600) { 
          isGatekeeperDashing = false;
        }
      }

      let gdx, gdy;
      if (isGatekeeperDashing && dashTarget) {
        gdx = dashTarget.x - prev.x;
        gdy = dashTarget.y - prev.y;
      } else {
        let nearestToken = tokens[0] || {x: width/2, y: height/2};
        let minTokenDist = Infinity;
        tokens.forEach(t => {
          const d = Math.sqrt((t.x - player.x)**2 + (t.y - player.y)**2);
          if (d < minTokenDist) { minTokenDist = d; nearestToken = t; }
        });
        const interceptRatio = isUltra ? 0.8 : 0.6;
        const targetX = nearestToken.x + (player.x - nearestToken.x) * interceptRatio;
        const targetY = nearestToken.y + (player.y - nearestToken.y) * interceptRatio;
        gdx = targetX - prev.x;
        gdy = targetY - prev.y;
      }

      // NOTE: Boss can no longer go through. AI is restricted to direct pathing.
      // If we left wrap-aware pathing, the boss would walk into walls trying to reach the "shortest" path.
      
      const gdist = Math.sqrt(gdx * gdx + gdy * gdy) || 1;
      const vx = (gdx / gdist) * currentSpeed;
      const vy = (gdy / gdist) * currentSpeed;

      // Distance check for collision (considering wrap-aware player but boss is static box)
      let collisionDx = Math.abs(player.x - prev.x);
      let collisionDy = Math.abs(player.y - prev.y);
      if (collisionDx > width / 2) collisionDx = width - collisionDx;
      if (collisionDy > height / 2) collisionDy = height - collisionDy;
      const collisionDist = Math.sqrt(collisionDx * collisionDx + collisionDy * collisionDy);
      
      if (collisionDist < player.radius + prev.radius && !player.isBlocking) {
        onGameOver(player.score);
      }

      let lastFired = prev.lastFired;
      if (now - lastFired > fireRate && !isGatekeeperDashing) {
        let aimDx = player.x - prev.x;
        let aimDy = player.y - prev.y;
        if (aimDx > width / 2) aimDx -= width;
        else if (aimDx < -width / 2) aimDx += width;
        if (aimDy > height / 2) aimDy -= height;
        else if (aimDy < -height / 2) aimDy += height;

        const baseAngle = Math.atan2(aimDy, aimDx);
        const newProjs: Projectile[] = [];
        if (isUltra) {
          const spread = 0.25;
          [-spread, 0, spread].forEach((offset, idx) => {
            newProjs.push({
              id: `proj-${now}-${idx}`, x: prev.x, y: prev.y, radius: 8, color: '#d946ef',
              vx: Math.cos(baseAngle + offset) * PROJECTILE_SPEED,
              vy: Math.sin(baseAngle + offset) * PROJECTILE_SPEED, isUltra: true
            });
          });
        } else {
          newProjs.push({
            id: `proj-${now}`, x: prev.x, y: prev.y, radius: 6, color: '#ff4444',
            vx: Math.cos(baseAngle) * PROJECTILE_SPEED, vy: Math.sin(baseAngle) * PROJECTILE_SPEED, isUltra: false
          });
        }
        setProjectiles(old => [...old, ...newProjs]);
        lastFired = now;
      }

      // NO WRAPPING FOR BOSS: Clamp to boundaries
      let gx = Math.max(prev.radius, Math.min(width - prev.radius, prev.x + vx));
      let gy = Math.max(prev.radius, Math.min(height - prev.radius, prev.y + vy));

      return { ...prev, x: gx, y: gy, lastFired, isUltra, lastDash: lastGatekeeperDash, isDashing: isGatekeeperDashing, dashTarget };
    });

    // 4. Projectiles & Obstacles
    setProjectiles(prevProjs => {
      return prevProjs.filter(p => {
        const nx = p.x + p.vx;
        const ny = p.y + p.vy;
        if (nx < 0 || nx > width || ny < 0 || ny > height) return false;
        
        let pdx = Math.abs(player.x - nx);
        let pdy = Math.abs(player.y - ny);
        if (pdx > width / 2) pdx = width - pdx;
        if (pdy > height / 2) pdy = height - pdy;
        
        if (Math.sqrt(pdx * pdx + pdy * pdy) < player.radius + p.radius && !player.isBlocking) {
          onGameOver(player.score);
          return false;
        }
        p.x = nx; p.y = ny;
        return true;
      });
    });

    setObstacles(prevObs => {
      const obstacleCount = Math.min(Math.floor(player.score / 8), 12);
      const current = [...prevObs];
      while (current.length < obstacleCount) {
        const side = Math.floor(Math.random() * 4);
        let x = 0, y = 0;
        if (side === 0) { x = Math.random() * width; y = -30; }
        else if (side === 1) { x = width + 30; y = Math.random() * height; }
        else if (side === 2) { x = Math.random() * width; y = height + 30; }
        else { x = -30; y = Math.random() * height; }
        current.push({
          id: `obs-${Date.now()}-${Math.random()}`, x, y, radius: 15, color: '#991b1b',
          vx: (Math.random() - 0.5) * 3, vy: (Math.random() - 0.5) * 3
        });
      }
      return current.map(o => {
        let nx = o.x + o.vx;
        let ny = o.y + o.vy;
        if (nx < 0 || nx > width) o.vx *= -1;
        if (ny < 0 || ny > height) o.vy *= -1;
        
        let odx = Math.abs(player.x - nx);
        let ody = Math.abs(player.y - ny);
        if (odx > width / 2) odx = width - odx;
        if (ody > height / 2) ody = height - ody;

        if (Math.sqrt(odx * odx + ody * ody) < player.radius + o.radius && !player.isBlocking) onGameOver(player.score);
        return { ...o, x: nx, y: ny };
      });
    });

    requestRef.current = requestAnimationFrame(update);
  }, [status, player, gatekeeper, tokens, joystickVector, onScoreUpdate, onGameOver, onAbilityUpdate, mobileDashTrigger, mobileBlockTrigger]);

  useEffect(() => {
    requestRef.current = requestAnimationFrame(update);
    return () => { if (requestRef.current) cancelAnimationFrame(requestRef.current); };
  }, [update]);

  const draw = useCallback(() => {
    if (!canvasRef.current) return;
    const ctx = canvasRef.current.getContext('2d');
    if (!ctx) return;
    ctx.clearRect(0, 0, canvasRef.current.width, canvasRef.current.height);

    // Grid
    ctx.strokeStyle = '#1e293b';
    ctx.lineWidth = 1;
    const gridSize = 50;
    for (let x = 0; x < canvasRef.current.width; x += gridSize) {
      ctx.beginPath(); ctx.moveTo(x, 0); ctx.lineTo(x, canvasRef.current.height); ctx.stroke();
    }
    for (let y = 0; y < canvasRef.current.height; y += gridSize) {
      ctx.beginPath(); ctx.moveTo(0, y); ctx.lineTo(canvasRef.current.width, y); ctx.stroke();
    }

    // Tokens
    tokens.forEach(t => {
      const pulseFactor = 1 + Math.sin(t.pulse) * 0.1;
      ctx.save();
      ctx.translate(t.x, t.y);
      ctx.rotate(t.rotation);
      ctx.shadowBlur = 15; ctx.shadowColor = t.color;
      ctx.fillStyle = t.color;
      ctx.beginPath(); ctx.arc(0, 0, t.radius * pulseFactor, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = '#000'; ctx.font = 'bold 10px Orbitron'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
      ctx.fillText('BALLZ', 0, 0); ctx.restore();
    });

    if (gatekeeper) {
      ctx.save();
      const isUltra = gatekeeper.isUltra;
      ctx.shadowBlur = gatekeeper.isDashing ? 80 : (isUltra ? 60 : 40);
      ctx.shadowColor = isUltra ? 'rgba(217, 70, 239, 1)' : 'rgba(239, 68, 68, 0.9)';
      ctx.fillStyle = isUltra ? '#d946ef' : '#ef4444';
      if (gatekeeper.isDashing) ctx.fillStyle = '#fff'; 
      ctx.beginPath(); ctx.arc(gatekeeper.x, gatekeeper.y, gatekeeper.radius, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = isUltra ? '#4a044e' : '#450a0a';
      ctx.beginPath(); ctx.arc(gatekeeper.x, gatekeeper.y, gatekeeper.radius * 0.6, 0, Math.PI * 2); ctx.fill();
      ctx.restore();
    }

    projectiles.forEach(p => {
      ctx.save(); ctx.shadowBlur = 12; ctx.shadowColor = p.color; ctx.fillStyle = p.color;
      ctx.beginPath(); ctx.arc(p.x, p.y, p.radius, 0, Math.PI * 2); ctx.fill(); ctx.restore();
    });
    obstacles.forEach(o => {
      ctx.save(); ctx.shadowBlur = 10; ctx.shadowColor = o.color; ctx.fillStyle = o.color;
      ctx.beginPath(); ctx.moveTo(o.x, o.y-o.radius); ctx.lineTo(o.x+o.radius, o.y+o.radius); ctx.lineTo(o.x-o.radius, o.y+o.radius); ctx.closePath(); ctx.fill(); ctx.restore();
    });

    ctx.save();
    if (player.isBlocking) {
      ctx.strokeStyle = '#fff';
      ctx.lineWidth = 4;
      ctx.beginPath(); ctx.arc(player.x, player.y, player.radius + 8, 0, Math.PI * 2); ctx.stroke();
    }
    ctx.shadowBlur = 20; ctx.shadowColor = player.color;
    ctx.fillStyle = player.isDashing ? '#fff' : player.color;
    ctx.beginPath(); ctx.arc(player.x, player.y, player.radius, 0, Math.PI * 2); ctx.fill();
    ctx.restore();
  }, [player, tokens, obstacles, gatekeeper, projectiles]);

  useEffect(() => { draw(); }, [draw]);

  return (
    <canvas
      ref={canvasRef}
      width={window.innerWidth}
      height={window.innerHeight}
      className="block w-full h-full bg-slate-950"
    />
  );
};

export default GameCanvas;
