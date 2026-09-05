export type GameState = 'title' | 'stage_intro' | 'playing' | 'paused' | 'game_over' | 'victory';

export type EnemyType = 'boss' | 'butterfly' | 'bee';

export type EnemyState = 'formation' | 'entering' | 'diving' | 'returning';

export interface Star {
  x: number;
  y: number;
  size: number;
  speed: number;
  color: string;
  twinkle: number;
  twinkleSpeed: number;
}

export interface Player {
  x: number;
  y: number;
  width: number;
  height: number;
  speed: number;
  lives: number;
  shootCooldown: number;
  isInvulnerable: boolean;
  invulnerableTimer: number;
  isDualFighter: boolean;
  shieldActive: boolean;
  shieldTimer: number;
}

export interface Bullet {
  x: number;
  y: number;
  width: number;
  height: number;
  vx: number;
  vy: number;
  isEnemy: boolean;
  color: string;
}

export interface Enemy {
  id: number;
  type: EnemyType;
  row: number;
  col: number;
  originX: number;
  originY: number;
  x: number;
  y: number;
  width: number;
  height: number;
  points: number;
  health: number;
  maxHealth: number;
  alive: boolean;
  state: EnemyState;
  // Dive physics
  diveTimer: number;
  diveDuration: number;
  diveStartX: number;
  diveStartY: number;
  diveTargetX: number;
  diveType: 'loop' | 'direct' | 'escort';
  animFrame: number;
  shootTimer: number;
}

export interface Particle {
  x: number;
  y: number;
  vx: number;
  vy: number;
  size: number;
  color: string;
  alpha: number;
  life: number;
  maxLife: number;
}

export interface FloatingText {
  id: number;
  x: number;
  y: number;
  text: string;
  color: string;
  alpha: number;
  scale: number;
  life: number;
}

export interface PowerUp {
  id: number;
  x: number;
  y: number;
  vy: number;
  type: 'dual' | 'shield' | 'speed' | 'bomb';
  width: number;
  height: number;
  animTimer: number;
}

export interface GameStats {
  score: number;
  highScore: number;
  stage: number;
  shotsFired: number;
  shotsHit: number;
}
