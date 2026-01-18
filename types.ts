
export enum GameStatus {
  MENU = 'MENU',
  PLAYING = 'PLAYING',
  GAME_OVER = 'GAME_OVER'
}

export interface GameObject {
  x: number;
  y: number;
  radius: number;
  color: string;
}

export interface Token extends GameObject {
  id: string;
  pulse: number;
  rotation: number;
}

export interface Obstacle extends GameObject {
  id: string;
  vx: number;
  vy: number;
}

export interface Projectile extends GameObject {
  id: string;
  vx: number;
  vy: number;
  isUltra?: boolean;
}

export interface Gatekeeper extends GameObject {
  vx: number;
  vy: number;
  lastFired: number;
  isUltra: boolean;
  lastDash: number;
  isDashing: boolean;
  dashTarget?: { x: number, y: number };
}

export interface Player extends GameObject {
  score: number;
  lastDash: number;
  lastBlock: number;
  isBlocking: boolean;
  isDashing: boolean;
}
