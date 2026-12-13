import React, { useEffect, useRef, useState, useCallback } from 'react';
import { 
  GameState, 
  Player, 
  Enemy, 
  Bullet, 
  Particle, 
  FloatingText, 
  Star, 
  PowerUp,
  GameStats 
} from '../types';
import { soundManager } from '../utils/audio';
import { PixelRenderer } from '../utils/pixelRenderer';
import { 
  Volume2, 
  VolumeX, 
  Play, 
  Pause, 
  RotateCcw, 
  Tv, 
  Zap, 
  Trophy, 
  Crosshair,
  Sparkles,
  ArrowLeft,
  ArrowRight
} from 'lucide-react';

const CANVAS_WIDTH = 480;
const CANVAS_HEIGHT = 640;

export const StarhiveGame: React.FC = () => {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);

  // High score loaded from localStorage
  const [stats, setStats] = useState<GameStats>(() => {
    const saved = (localStorage.getItem('starhive_high_score') ?? localStorage.getItem('galaga_high_score'));
    return {
      score: 0,
      highScore: saved ? parseInt(saved, 10) : 10000,
      stage: 1,
      shotsFired: 0,
      shotsHit: 0,
    };
  });

  const [gameState, setGameState] = useState<GameState>('title');
  const [isMuted, setIsMuted] = useState(false);
  const [crtEffect, setCrtEffect] = useState(true);
  const [autoFire, setAutoFire] = useState(false);
  const [activeLives, setActiveLives] = useState(3);

  // Game Engine Refs for 60fps canvas loop
  const stateRef = useRef<{
    gameState: GameState;
    player: Player;
    enemies: Enemy[];
    bullets: Bullet[];
    enemyBullets: Bullet[];
    particles: Particle[];
    floatingTexts: FloatingText[];
    powerUps: PowerUp[];
    stars: Star[];
    stats: GameStats;
    keys: Record<string, boolean>;
    frameCount: number;
    formationDirection: number;
    formationTimer: number;
    stageIntroTimer: number;
    shakeDuration: number;
    lastTime: number;
    touchControls: { left: boolean; right: boolean; fire: boolean };
  }>({
    gameState: 'title',
    player: {
      x: CANVAS_WIDTH / 2 - 16,
      y: CANVAS_HEIGHT - 55,
      width: 32,
      height: 32,
      speed: 5.5,
      lives: 3,
      shootCooldown: 0,
      isInvulnerable: false,
      invulnerableTimer: 0,
      isDualFighter: false,
      shieldActive: false,
      shieldTimer: 0,
    },
    enemies: [],
    bullets: [],
    enemyBullets: [],
    particles: [],
    floatingTexts: [],
    powerUps: [],
    stars: [],
    stats: {
      score: 0,
      highScore: 10000,
      stage: 1,
      shotsFired: 0,
      shotsHit: 0,
    },
    keys: {},
    frameCount: 0,
    formationDirection: 1,
    formationTimer: 0,
    stageIntroTimer: 0,
    shakeDuration: 0,
    lastTime: 0,
    touchControls: { left: false, right: false, fire: false },
  });

  // Sync stateRef with component stats
  useEffect(() => {
    stateRef.current.stats.highScore = stats.highScore;
  }, [stats.highScore]);

  // Sound mute sync
  const toggleMute = useCallback(() => {
    const nextMuted = !isMuted;
    setIsMuted(nextMuted);
    soundManager.setMuted(nextMuted);
  }, [isMuted]);

  // Initialize Stars Background
  const initStars = useCallback(() => {
    const stars: Star[] = [];
    const colors = ['#ffffff', '#82b1ff', '#ffe57f', '#ff80ab', '#b9f6ca'];
    for (let i = 0; i < 75; i++) {
      stars.push({
        x: Math.random() * CANVAS_WIDTH,
        y: Math.random() * CANVAS_HEIGHT,
        size: Math.random() < 0.25 ? 2.5 : Math.random() < 0.6 ? 1.5 : 1,
        speed: Math.random() * 1.5 + 0.4,
        color: colors[Math.floor(Math.random() * colors.length)],
        twinkle: Math.random() * Math.PI * 2,
        twinkleSpeed: Math.random() * 0.05 + 0.02,
      });
    }
    stateRef.current.stars = stars;
  }, []);

  // Initialize Enemy Armada for current stage
  const initArmada = useCallback((stageNumber: number) => {
    const enemies: Enemy[] = [];
    const rows = 4;
    const cols = 8;
    const startX = 52;
    const startY = 70;
    const gapX = 46;
    const gapY = 36;

    let idCounter = 1;
    for (let r = 0; r < rows; r++) {
      for (let c = 0; c < cols; c++) {
        let type: 'boss' | 'butterfly' | 'bee' = 'bee';
        let points = 50;
        let health = 1;

        if (r === 0) {
          // Top row: Core Wardens (Row 0, center 4 are bosses, ends are empty or butterflies)
          if (c >= 2 && c <= 5) {
            type = 'boss';
            points = 150;
            health = 2; // Takes 2 hits to destroy!
          } else {
            type = 'butterfly';
            points = 80;
          }
        } else if (r === 1) {
          // Row 1: Red Butterflies
          type = 'butterfly';
          points = 80;
        } else {
          // Row 2 & 3: Yellow Bees
          type = 'bee';
          points = 50;
        }

        enemies.push({
          id: idCounter++,
          type,
          row: r,
          col: c,
          originX: startX + c * gapX,
          originY: startY + r * gapY,
          x: startX + c * gapX,
          y: startY + r * gapY,
          width: 26,
          height: 22,
          points,
          health,
          maxHealth: health,
          alive: true,
          state: 'formation',
          diveTimer: 0,
          diveDuration: 120,
          diveStartX: 0,
          diveStartY: 0,
          diveTargetX: 0,
          diveType: Math.random() > 0.5 ? 'loop' : 'direct',
          animFrame: Math.floor(Math.random() * 10),
          shootTimer: Math.floor(Math.random() * 60) + 40,
        });
      }
    }

    stateRef.current.enemies = enemies;
    stateRef.current.bullets = [];
    stateRef.current.enemyBullets = [];
    stateRef.current.powerUps = [];
    stateRef.current.stageIntroTimer = 110; // Show STAGE X - READY
    soundManager.playStageStart();
  }, []);

  // Start New Game
  const startNewGame = useCallback(() => {
    stateRef.current.gameState = 'stage_intro';
    setGameState('stage_intro');

    stateRef.current.stats.score = 0;
    stateRef.current.stats.stage = 1;
    stateRef.current.stats.shotsFired = 0;
    stateRef.current.stats.shotsHit = 0;

    stateRef.current.player = {
      x: CANVAS_WIDTH / 2 - 16,
      y: CANVAS_HEIGHT - 55,
      width: 32,
      height: 32,
      speed: 5.5,
      lives: 3,
      shootCooldown: 0,
      isInvulnerable: true,
      invulnerableTimer: 90,
      isDualFighter: false,
      shieldActive: false,
      shieldTimer: 0,
    };

    setActiveLives(3);
    setStats(prev => ({
      ...prev,
      score: 0,
      stage: 1,
      shotsFired: 0,
      shotsHit: 0,
    }));

    initArmada(1);
  }, [initArmada]);

  // Restart / Next Stage
  const proceedNextStage = useCallback(() => {
    const nextStage = stateRef.current.stats.stage + 1;
    stateRef.current.stats.stage = nextStage;
    stateRef.current.gameState = 'stage_intro';
    setGameState('stage_intro');

    setStats(prev => ({ ...prev, stage: nextStage }));

    // Reset player position with invulnerability
    stateRef.current.player.x = CANVAS_WIDTH / 2 - 16;
    stateRef.current.player.isInvulnerable = true;
    stateRef.current.player.invulnerableTimer = 80;

    initArmada(nextStage);
  }, [initArmada]);

  // Spawn Explosion Particles
  const spawnExplosion = (x: number, y: number, color: string, count: number = 18) => {
    for (let i = 0; i < count; i++) {
      const angle = Math.random() * Math.PI * 2;
      const speed = Math.random() * 5 + 1.5;
      stateRef.current.particles.push({
        x,
        y,
        vx: Math.cos(angle) * speed,
        vy: Math.sin(angle) * speed,
        size: Math.random() * 3 + 1.5,
        color: Math.random() > 0.4 ? color : '#ffffff',
        alpha: 1,
        life: 0,
        maxLife: Math.floor(Math.random() * 20) + 18,
      });
    }
  };

  // Spawn Floating Score Text
  const spawnFloatingText = (x: number, y: number, text: string, color: string = '#ffff00') => {
    stateRef.current.floatingTexts.push({
      id: Math.random(),
      x,
      y,
      text,
      color,
      alpha: 1,
      scale: 1,
      life: 0,
    });
  };

  // Spawn Random Power-Up
  const maybeSpawnPowerUp = (x: number, y: number) => {
    if (Math.random() < 0.18) {
      const types: Array<'dual' | 'shield' | 'speed' | 'bomb'> = ['dual', 'shield', 'speed', 'bomb'];
      const type = types[Math.floor(Math.random() * types.length)];
      stateRef.current.powerUps.push({
        id: Math.random(),
        x: x - 12,
        y: y - 8,
        vy: 1.8,
        type,
        width: 24,
        height: 14,
        animTimer: 0,
      });
    }
  };

  // Trigger Player Fire
  const firePlayerMissile = useCallback(() => {
    const s = stateRef.current;
    if (s.gameState !== 'playing' || s.player.lives <= 0) return;
    if (s.player.shootCooldown > 0) return;

    // Classic arcade missile count cap (up to 4 active missiles)
    if (s.bullets.length >= (s.player.isDualFighter ? 6 : 4)) return;

    s.stats.shotsFired += s.player.isDualFighter ? 2 : 1;
    soundManager.playShoot(s.player.isDualFighter);

    if (s.player.isDualFighter) {
      // Left and right ship missiles
      s.bullets.push({
        x: s.player.x - 14 + 14,
        y: s.player.y - 4,
        width: 3,
        height: 10,
        vx: 0,
        vy: -9.5,
        isEnemy: false,
        color: '#ff2a6d',
      });
      s.bullets.push({
        x: s.player.x + 14 + 14,
        y: s.player.y - 4,
        width: 3,
        height: 10,
        vx: 0,
        vy: -9.5,
        isEnemy: false,
        color: '#ff2a6d',
      });
    } else {
      s.bullets.push({
        x: s.player.x + s.player.width / 2 - 1.5,
        y: s.player.y - 4,
        width: 3,
        height: 10,
        vx: 0,
        vy: -9.5,
        isEnemy: false,
        color: '#ff2a6d',
      });
    }

    s.player.shootCooldown = 12; // Snappy fire rate
  }, []);

  // Setup Keyboard Listeners
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      stateRef.current.keys[e.code] = true;

      if (['Space', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight'].includes(e.code)) {
        e.preventDefault();
      }

      if (e.code === 'KeyP') {
        if (stateRef.current.gameState === 'playing') {
          stateRef.current.gameState = 'paused';
          setGameState('paused');
        } else if (stateRef.current.gameState === 'paused') {
          stateRef.current.gameState = 'playing';
          setGameState('playing');
        }
      }

      if (e.code === 'KeyM') {
        toggleMute();
      }

      if (e.code === 'Enter') {
        if (stateRef.current.gameState === 'title' || stateRef.current.gameState === 'game_over') {
          startNewGame();
        }
      }

      if (e.code === 'Space') {
        if (stateRef.current.gameState === 'title') {
          startNewGame();
        } else if (stateRef.current.gameState === 'playing') {
          firePlayerMissile();
        }
      }
    };

    const handleKeyUp = (e: KeyboardEvent) => {
      stateRef.current.keys[e.code] = false;
    };

    window.addEventListener('keydown', handleKeyDown);
    window.addEventListener('keyup', handleKeyUp);
    return () => {
      window.removeEventListener('keydown', handleKeyDown);
      window.removeEventListener('keyup', handleKeyUp);
    };
  }, [toggleMute, startNewGame, firePlayerMissile]);

  // Main 60FPS Game Loop
  useEffect(() => {
    initStars();
    let animId: number;

    const gameLoop = () => {
      const s = stateRef.current;
      s.frameCount++;

      // Update Screen Shake
      if (s.shakeDuration > 0) {
        s.shakeDuration--;
      }

      // Update Starfield (Always scrolls in background)
      s.stars.forEach(star => {
        star.y += star.speed;
        star.twinkle += star.twinkleSpeed;
        if (star.y > CANVAS_HEIGHT) {
          star.y = 0;
          star.x = Math.random() * CANVAS_WIDTH;
        }
      });

      // Update Stage Intro Screen Timer
      if (s.gameState === 'stage_intro') {
        s.stageIntroTimer--;
        if (s.stageIntroTimer <= 0) {
          s.gameState = 'playing';
          setGameState('playing');
        }
      }

      // ACTIVE PLAYING LOGIC
      if (s.gameState === 'playing') {
        // 1. Player Input & Movement
        const moveLeft = s.keys['ArrowLeft'] || s.keys['KeyA'] || s.touchControls.left;
        const moveRight = s.keys['ArrowRight'] || s.keys['KeyD'] || s.touchControls.right;

        const effectiveSpeed = s.player.speed;
        if (moveLeft && s.player.x > 8) {
          s.player.x -= effectiveSpeed;
        }
        if (moveRight && s.player.x < CANVAS_WIDTH - s.player.width - 8) {
          s.player.x += effectiveSpeed;
        }

        // Auto-fire or space hold
        if (autoFire || s.keys['Space'] || s.touchControls.fire) {
          if (s.player.shootCooldown <= 0) {
            firePlayerMissile();
          }
        }
        if (s.player.shootCooldown > 0) {
          s.player.shootCooldown--;
        }

        // Invulnerability countdown
        if (s.player.isInvulnerable) {
          s.player.invulnerableTimer--;
          if (s.player.invulnerableTimer <= 0) {
            s.player.isInvulnerable = false;
          }
        }

        // Shield countdown
        if (s.player.shieldActive) {
          s.player.shieldTimer--;
          if (s.player.shieldTimer <= 0) {
            s.player.shieldActive = false;
          }
        }

        // 2. Player Bullets
        for (let i = s.bullets.length - 1; i >= 0; i--) {
          const b = s.bullets[i];
          b.y += b.vy;
          if (b.y < -10) {
            s.bullets.splice(i, 1);
            continue;
          }

          // Bullet Collision with Enemies
          for (let j = 0; j < s.enemies.length; j++) {
            const e = s.enemies[j];
            if (!e.alive) continue;

            if (
              b.x > e.x &&
              b.x < e.x + e.width &&
              b.y > e.y &&
              b.y < e.y + e.height
            ) {
              // Bullet hit enemy!
              s.bullets.splice(i, 1);
              s.stats.shotsHit++;

              e.health--;

              if (e.health <= 0) {
                // Enemy Destroyed!
                e.alive = false;
                const isDiving = e.state === 'diving';
                // Higher points when destroyed during dive!
                const earnedPoints = isDiving ? e.points * 2 : e.points;
                
                s.stats.score += earnedPoints;
                if (s.stats.score > s.stats.highScore) {
                  s.stats.highScore = s.stats.score;
                  localStorage.setItem('starhive_high_score', s.stats.highScore.toString());
                }

                spawnExplosion(e.x + e.width / 2, e.y + e.height / 2, e.type === 'boss' ? '#00e676' : e.type === 'butterfly' ? '#ff1744' : '#ffd600', 22);
                spawnFloatingText(e.x, e.y, `+${earnedPoints}`, isDiving ? '#ffeb3b' : '#ffffff');
                soundManager.playExplosion(e.type === 'boss' ? 'boss' : 'small');

                // Chance to drop power-up
                maybeSpawnPowerUp(e.x + e.width / 2, e.y + e.height / 2);
              } else {
                // Boss damaged (first hit)
                soundManager.playBossShieldHit();
                spawnFloatingText(e.x, e.y - 10, 'HIT!', '#00e5ff');
                spawnExplosion(e.x + e.width / 2, e.y + e.height / 2, '#2979ff', 8);
              }

              break;
            }
          }
        }

        // 3. Enemy Formation Sway
        s.formationTimer++;
        const swayOffset = Math.sin(s.frameCount * 0.04) * 28;
        const breathScale = 1 + Math.sin(s.frameCount * 0.02) * 0.08;

        s.enemies.forEach(e => {
          if (e.alive && e.state === 'formation') {
            const centerOffsetX = (e.originX - CANVAS_WIDTH / 2) * breathScale;
            e.x = CANVAS_WIDTH / 2 + centerOffsetX + swayOffset;
            e.y = e.originY + Math.cos(s.frameCount * 0.04) * 4;
          }
        });

        // 4. Enemy Dive Decision
        const aliveEnemies = s.enemies.filter(e => e.alive);
        const aliveInFormation = aliveEnemies.filter(e => e.state === 'formation');

        // Dive probability increases with stage
        const diveRate = Math.min(0.015 + s.stats.stage * 0.003, 0.045);
        if (aliveInFormation.length > 0 && Math.random() < diveRate) {
          const diver = aliveInFormation[Math.floor(Math.random() * aliveInFormation.length)];
          diver.state = 'diving';
          diver.diveTimer = 0;
          diver.diveStartX = diver.x;
          diver.diveStartY = diver.y;
          diver.diveTargetX = s.player.x + (Math.random() * 60 - 30);
          diver.diveType = Math.random() > 0.4 ? 'loop' : 'direct';
          soundManager.playDiveSwoop();

          // If Boss dives, occasionally bring a butterfly escort!
          if (diver.type === 'boss' && Math.random() < 0.6) {
            const escort = aliveInFormation.find(e => e.type === 'butterfly' && e.id !== diver.id);
            if (escort) {
              escort.state = 'diving';
              escort.diveTimer = 0;
              escort.diveStartX = escort.x;
              escort.diveStartY = escort.y;
              escort.diveTargetX = diver.diveTargetX + 35;
              escort.diveType = 'escort';
            }
          }
        }

        // 5. Update Diving Enemies Physics
        s.enemies.forEach(e => {
          if (!e.alive) return;

          if (e.state === 'diving') {
            e.diveTimer++;
            const t = e.diveTimer;

            if (e.diveType === 'loop') {
              // Classic looping trajectory
              e.y += 3.8 + s.stats.stage * 0.25;
              e.x += Math.sin(t * 0.08) * 5.5 + (e.diveTargetX - e.diveStartX) * 0.012;
            } else if (e.diveType === 'escort') {
              e.y += 3.6 + s.stats.stage * 0.2;
              e.x += Math.sin(t * 0.07 + 0.5) * 4.5;
            } else {
              // Direct dive
              e.y += 4.2 + s.stats.stage * 0.3;
              e.x += Math.sin(t * 0.09) * 3;
            }

            // Dive shooting
            if (e.shootTimer > 0) {
              e.shootTimer--;
            } else if (e.y < s.player.y - 80) {
              // Aim towards player
              const dx = (s.player.x + s.player.width / 2) - (e.x + e.width / 2);
              const dy = s.player.y - e.y;
              const dist = Math.hypot(dx, dy);
              const bulletSpeed = 4.2 + Math.min(s.stats.stage * 0.3, 2.5);

              s.enemyBullets.push({
                x: e.x + e.width / 2 - 2,
                y: e.y + e.height,
                width: 4,
                height: 8,
                vx: (dx / dist) * bulletSpeed,
                vy: (dy / dist) * bulletSpeed,
                isEnemy: true,
                color: '#ffd600',
              });

              soundManager.playEnemyShoot();
              e.shootTimer = Math.floor(Math.random() * 50) + 40;
            }

            // Reached bottom: fly in loop back to the top of screen
            if (e.y > CANVAS_HEIGHT + 30) {
              e.y = -30;
              e.x = e.originX;
              e.state = 'returning';
            }
          } else if (e.state === 'returning') {
            // Glide smoothly back to formation slot
            const dx = e.originX - e.x;
            const dy = e.originY - e.y;
            e.x += dx * 0.06;
            e.y += Math.max(dy * 0.06, 2.5);

            if (Math.hypot(dx, dy) < 8) {
              e.x = e.originX;
              e.y = e.originY;
              e.state = 'formation';
            }
          }
        });

        // 6. Enemy Random Sniping in Formation
        if (aliveInFormation.length > 0 && Math.random() < 0.012 + s.stats.stage * 0.002) {
          const shooter = aliveInFormation[Math.floor(Math.random() * aliveInFormation.length)];
          s.enemyBullets.push({
            x: shooter.x + shooter.width / 2 - 2,
            y: shooter.y + shooter.height,
            width: 4,
            height: 8,
            vx: 0,
            vy: 3.8 + Math.min(s.stats.stage * 0.2, 2.0),
            isEnemy: true,
            color: '#ff1744',
          });
          soundManager.playEnemyShoot();
        }

        // 7. Enemy Bullets Update & Hit Player
        for (let i = s.enemyBullets.length - 1; i >= 0; i--) {
          const eb = s.enemyBullets[i];
          eb.x += eb.vx;
          eb.y += eb.vy;

          if (eb.y > CANVAS_HEIGHT + 20 || eb.x < -20 || eb.x > CANVAS_WIDTH + 20) {
            s.enemyBullets.splice(i, 1);
            continue;
          }

          // Check hit with Player
          if (
            !s.player.isInvulnerable &&
            eb.x > s.player.x - 4 &&
            eb.x < s.player.x + s.player.width + 4 &&
            eb.y > s.player.y &&
            eb.y < s.player.y + s.player.height
          ) {
            s.enemyBullets.splice(i, 1);

            // Shield absorbed hit!
            if (s.player.shieldActive) {
              s.player.shieldActive = false;
              soundManager.playBossShieldHit();
              spawnFloatingText(s.player.x, s.player.y - 15, 'SHIELD BROKEN!', '#00e5ff');
              spawnExplosion(s.player.x + s.player.width / 2, s.player.y + s.player.height / 2, '#00e5ff', 12);
              continue;
            }

            // If dual fighter, lose one fighter first!
            if (s.player.isDualFighter) {
              s.player.isDualFighter = false;
              s.player.isInvulnerable = true;
              s.player.invulnerableTimer = 60;
              s.shakeDuration = 15;
              soundManager.playExplosion('small');
              spawnExplosion(s.player.x, s.player.y, '#ff1744', 16);
              spawnFloatingText(s.player.x, s.player.y - 15, 'FIGHTER LOST!', '#ff1744');
              continue;
            }

            // Player takes fatal damage!
            s.player.lives--;
            setActiveLives(s.player.lives);
            s.shakeDuration = 25;
            spawnExplosion(s.player.x + s.player.width / 2, s.player.y + s.player.height / 2, '#ff1744', 30);
            soundManager.playExplosion('player');

            if (s.player.lives <= 0) {
              s.gameState = 'game_over';
              setGameState('game_over');
              soundManager.playGameOver();
            } else {
              // Respawn invulnerability
              s.player.isInvulnerable = true;
              s.player.invulnerableTimer = 110;
              s.player.x = CANVAS_WIDTH / 2 - 16;
            }
          }
        }

        // 8. Player Ship Collision with Diving Enemies
        s.enemies.forEach(e => {
          if (!e.alive) return;
          if (
            !s.player.isInvulnerable &&
            e.x < s.player.x + s.player.width &&
            e.x + e.width > s.player.x &&
            e.y < s.player.y + s.player.height &&
            e.y + e.height > s.player.y
          ) {
            // Direct collision!
            e.alive = false;
            spawnExplosion(e.x + e.width / 2, e.y + e.height / 2, '#ff1744', 20);

            if (s.player.shieldActive) {
              s.player.shieldActive = false;
              soundManager.playBossShieldHit();
              spawnFloatingText(s.player.x, s.player.y - 15, 'SHIELD SAVED!', '#00e5ff');
              return;
            }

            if (s.player.isDualFighter) {
              s.player.isDualFighter = false;
              s.player.isInvulnerable = true;
              s.player.invulnerableTimer = 60;
              s.shakeDuration = 15;
              soundManager.playExplosion('small');
              return;
            }

            s.player.lives--;
            setActiveLives(s.player.lives);
            s.shakeDuration = 25;
            spawnExplosion(s.player.x + s.player.width / 2, s.player.y + s.player.height / 2, '#ff1744', 30);
            soundManager.playExplosion('player');

            if (s.player.lives <= 0) {
              s.gameState = 'game_over';
              setGameState('game_over');
              soundManager.playGameOver();
            } else {
              s.player.isInvulnerable = true;
              s.player.invulnerableTimer = 110;
              s.player.x = CANVAS_WIDTH / 2 - 16;
            }
          }
        });

        // 9. Power-Ups Movement & Catching
        for (let i = s.powerUps.length - 1; i >= 0; i--) {
          const p = s.powerUps[i];
          p.y += p.vy;

          if (p.y > CANVAS_HEIGHT + 20) {
            s.powerUps.splice(i, 1);
            continue;
          }

          // Picked up by player
          if (
            p.x < s.player.x + s.player.width &&
            p.x + p.width > s.player.x &&
            p.y < s.player.y + s.player.height &&
            p.y + p.height > s.player.y
          ) {
            s.powerUps.splice(i, 1);
            soundManager.playPowerUp();

            if (p.type === 'dual') {
              s.player.isDualFighter = true;
              spawnFloatingText(s.player.x, s.player.y - 20, 'TWIN DART!', '#00e5ff');
            } else if (p.type === 'shield') {
              s.player.shieldActive = true;
              s.player.shieldTimer = 600; // 10 seconds of shield
              spawnFloatingText(s.player.x, s.player.y - 20, 'SHIELD ONLINE!', '#76ff03');
            } else if (p.type === 'speed') {
              s.player.speed = 7.5;
              setTimeout(() => {
                stateRef.current.player.speed = 5.5;
              }, 8000);
              spawnFloatingText(s.player.x, s.player.y - 20, 'MAX SPEED!', '#ffd600');
            } else if (p.type === 'bomb') {
              // Screen bomb clears normal diving enemies!
              s.enemies.forEach(en => {
                if (en.alive && en.state === 'diving') {
                  en.alive = false;
                  spawnExplosion(en.x, en.y, '#ff1744', 18);
                  s.stats.score += en.points;
                }
              });
              s.enemyBullets = [];
              s.shakeDuration = 20;
              soundManager.playExplosion('boss');
              spawnFloatingText(CANVAS_WIDTH / 2 - 40, CANVAS_HEIGHT / 2, 'EMP BOMB!', '#ff1744');
            }
          }
        }

        // 10. Check Stage Clear (Victory condition for wave)
        const anyEnemyAlive = s.enemies.some(e => e.alive);
        if (!anyEnemyAlive) {
          s.gameState = 'victory';
          setGameState('victory');
          soundManager.playExtraLife();
          setTimeout(() => {
            proceedNextStage();
          }, 2400);
        }

        // Update score state for UI
        setStats(prev => ({
          ...prev,
          score: s.stats.score,
          highScore: s.stats.highScore,
          stage: s.stats.stage,
          shotsFired: s.stats.shotsFired,
          shotsHit: s.stats.shotsHit,
        }));
      }

      // Update Particles
      for (let i = s.particles.length - 1; i >= 0; i--) {
        const p = s.particles[i];
        p.x += p.vx;
        p.y += p.vy;
        p.life++;
        p.alpha = 1 - p.life / p.maxLife;
        if (p.life >= p.maxLife) {
          s.particles.splice(i, 1);
        }
      }

      // Update Floating Texts
      for (let i = s.floatingTexts.length - 1; i >= 0; i--) {
        const ft = s.floatingTexts[i];
        ft.y -= 0.75;
        ft.life++;
        ft.alpha = Math.max(0, 1 - ft.life / 45);
        if (ft.life >= 45) {
          s.floatingTexts.splice(i, 1);
        }
      }

      // DRAW PHASE
      const canvas = canvasRef.current;
      if (canvas) {
        const ctx = canvas.getContext('2d');
        if (ctx) {
          // Setup crisp pixel rendering
          ctx.imageSmoothingEnabled = false;

          ctx.save();
          // Apply screen shake
          if (s.shakeDuration > 0) {
            const dx = (Math.random() - 0.5) * 8;
            const dy = (Math.random() - 0.5) * 8;
            ctx.translate(dx, dy);
          }

          // Clear background
          ctx.fillStyle = '#04040c';
          ctx.fillRect(0, 0, CANVAS_WIDTH, CANVAS_HEIGHT);

          // Draw Stars with twinkling
          s.stars.forEach(star => {
            const alpha = 0.4 + Math.sin(star.twinkle) * 0.5;
            ctx.fillStyle = star.color;
            ctx.globalAlpha = Math.max(0.1, alpha);
            ctx.fillRect(Math.round(star.x), Math.round(star.y), star.size, star.size);
          });
          ctx.globalAlpha = 1;

          // Draw Floating Text Popups
          s.floatingTexts.forEach(ft => {
            ctx.save();
            ctx.globalAlpha = ft.alpha;
            ctx.fillStyle = ft.color;
            ctx.font = 'bold 11px "Press Start 2P", monospace';
            ctx.textAlign = 'center';
            ctx.fillText(ft.text, ft.x, ft.y);
            ctx.restore();
          });

          // Draw Power-Ups
          s.powerUps.forEach(pu => {
            PixelRenderer.drawPowerUp(ctx, pu, s.frameCount);
          });

          // Draw Enemies
          s.enemies.forEach(e => {
            if (e.alive) {
              PixelRenderer.drawEnemy(ctx, e, s.frameCount);
            }
          });

          // Draw Player Bullets
          s.bullets.forEach(b => {
            ctx.fillStyle = b.color;
            ctx.fillRect(Math.round(b.x), Math.round(b.y), b.width, b.height);
            // Bullet glow
            ctx.fillStyle = '#ffffff';
            ctx.fillRect(Math.round(b.x + 1), Math.round(b.y + 1), 1, b.height - 2);
          });

          // Draw Enemy Bullets
          s.enemyBullets.forEach(eb => {
            ctx.fillStyle = eb.color;
            ctx.fillRect(Math.round(eb.x), Math.round(eb.y), eb.width, eb.height);
            ctx.fillStyle = '#ffffff';
            ctx.fillRect(Math.round(eb.x + 1), Math.round(eb.y + 1), eb.width - 2, eb.height - 2);
          });

          // Draw Player
          if (s.gameState === 'playing' || s.gameState === 'stage_intro' || s.gameState === 'victory') {
            if (s.player.lives > 0) {
              PixelRenderer.drawPlayer(ctx, s.player, s.frameCount);
            }
          }

          // Draw Particles
          s.particles.forEach(p => {
            ctx.save();
            ctx.globalAlpha = p.alpha;
            ctx.fillStyle = p.color;
            ctx.fillRect(Math.round(p.x), Math.round(p.y), p.size, p.size);
            ctx.restore();
          });

          // Draw Classic Arcade HUD
          // Top Bar: 1UP  HIGH SCORE  STAGE
          ctx.fillStyle = '#ff1744';
          ctx.font = '10px "Press Start 2P", monospace';
          ctx.fillText('1UP', 25, 22);

          ctx.fillStyle = '#ffffff';
          ctx.fillText(s.stats.score.toString().padStart(6, '0'), 25, 38);

          ctx.fillStyle = '#ff1744';
          ctx.fillText('HIGH SCORE', CANVAS_WIDTH / 2 - 45, 22);

          ctx.fillStyle = '#ffffff';
          ctx.fillText(s.stats.highScore.toString().padStart(6, '0'), CANVAS_WIDTH / 2 - 25, 38);

          // Bottom Bar: Lives Icons & Stage Badges
          const bottomY = CANVAS_HEIGHT - 18;
          ctx.fillStyle = '#ffffff';
          for (let l = 0; l < Math.max(0, s.player.lives - 1); l++) {
            PixelRenderer.drawMiniFighter(ctx, 20 + l * 18, bottomY - 12);
          }

          // Stage Badges on bottom right
          PixelRenderer.drawStageBadges(ctx, CANVAS_WIDTH - 90, bottomY - 12, s.stats.stage);

          // OVERLAYS
          if (s.gameState === 'title') {
            ctx.fillStyle = 'rgba(0, 0, 0, 0.75)';
            ctx.fillRect(0, 0, CANVAS_WIDTH, CANVAS_HEIGHT);

            // Title Graphic
            ctx.fillStyle = '#ffd600';
            ctx.font = '22px "Press Start 2P", monospace';
            ctx.textAlign = 'center';
            ctx.fillText('STARHIVE', CANVAS_WIDTH / 2, 180);

            ctx.fillStyle = '#00e5ff';
            ctx.font = '16px "Press Start 2P", monospace';
            ctx.fillText('星 巢 突 擊', CANVAS_WIDTH / 2, 220);

            // Enemy Point Table
            ctx.font = '10px "Press Start 2P", monospace';
            const tableY = 275;
            
            // Boss
            ctx.fillStyle = '#e040fb';
            ctx.fillText('CORE WARDEN', CANVAS_WIDTH / 2 - 50, tableY);
            ctx.fillStyle = '#ffffff';
            ctx.fillText('150 PTS (400 DIVE)', CANVAS_WIDTH / 2 + 65, tableY);

            // Butterfly
            ctx.fillStyle = '#b388ff';
            ctx.fillText('RAY SCOUT', CANVAS_WIDTH / 2 - 50, tableY + 30);
            ctx.fillStyle = '#ffffff';
            ctx.fillText('80 PTS (160 DIVE)', CANVAS_WIDTH / 2 + 65, tableY + 30);

            // Bee
            ctx.fillStyle = '#18ffff';
            ctx.fillText('SPARK DRONE', CANVAS_WIDTH / 2 - 50, tableY + 60);
            ctx.fillStyle = '#ffffff';
            ctx.fillText('50 PTS (100 DIVE)', CANVAS_WIDTH / 2 + 65, tableY + 60);

            // Blink Start text
            if (Math.floor(s.frameCount / 25) % 2 === 0) {
              ctx.fillStyle = '#ffff00';
              ctx.font = '12px "Press Start 2P", monospace';
              ctx.fillText('PRESS SPACE TO START', CANVAS_WIDTH / 2, 450);
            }

            ctx.fillStyle = '#82b1ff';
            ctx.font = '9px "Press Start 2P", monospace';
            ctx.fillText('STARHIVE PROJECT 2026', CANVAS_WIDTH / 2, 540);
            ctx.textAlign = 'left';
          } else if (s.gameState === 'stage_intro') {
            ctx.fillStyle = 'rgba(0, 0, 0, 0.4)';
            ctx.fillRect(0, 0, CANVAS_WIDTH, CANVAS_HEIGHT);

            ctx.textAlign = 'center';
            ctx.fillStyle = '#00e5ff';
            ctx.font = '16px "Press Start 2P", monospace';
            ctx.fillText(`STAGE ${s.stats.stage}`, CANVAS_WIDTH / 2, CANVAS_HEIGHT / 2 - 15);

            ctx.fillStyle = '#ffd600';
            ctx.font = '14px "Press Start 2P", monospace';
            ctx.fillText('READY!', CANVAS_WIDTH / 2, CANVAS_HEIGHT / 2 + 20);
            ctx.textAlign = 'left';
          } else if (s.gameState === 'paused') {
            ctx.fillStyle = 'rgba(0, 0, 0, 0.65)';
            ctx.fillRect(0, 0, CANVAS_WIDTH, CANVAS_HEIGHT);

            ctx.textAlign = 'center';
            ctx.fillStyle = '#ffff00';
            ctx.font = '18px "Press Start 2P", monospace';
            ctx.fillText('PAUSED', CANVAS_WIDTH / 2, CANVAS_HEIGHT / 2);
            ctx.fillStyle = '#ffffff';
            ctx.font = '10px "Press Start 2P", monospace';
            ctx.fillText('PRESS P TO RESUME', CANVAS_WIDTH / 2, CANVAS_HEIGHT / 2 + 30);
            ctx.textAlign = 'left';
          } else if (s.gameState === 'victory') {
            ctx.textAlign = 'center';
            ctx.fillStyle = '#00e676';
            ctx.font = '16px "Press Start 2P", monospace';
            ctx.fillText('STAGE CLEARED!', CANVAS_WIDTH / 2, CANVAS_HEIGHT / 2 - 10);
            ctx.fillStyle = '#ffffff';
            ctx.font = '10px "Press Start 2P", monospace';
            ctx.fillText('PREPARE FOR NEXT WAVE...', CANVAS_WIDTH / 2, CANVAS_HEIGHT / 2 + 20);
            ctx.textAlign = 'left';
          } else if (s.gameState === 'game_over') {
            ctx.fillStyle = 'rgba(0, 0, 0, 0.78)';
            ctx.fillRect(0, 0, CANVAS_WIDTH, CANVAS_HEIGHT);

            ctx.textAlign = 'center';
            ctx.fillStyle = '#ff1744';
            ctx.font = '22px "Press Start 2P", monospace';
            ctx.fillText('GAME OVER', CANVAS_WIDTH / 2, CANVAS_HEIGHT / 2 - 70);

            // Accuracy results
            const accuracy = s.stats.shotsFired > 0 
              ? Math.round((s.stats.shotsHit / s.stats.shotsFired) * 100) 
              : 0;

            ctx.fillStyle = '#00e5ff';
            ctx.font = '10px "Press Start 2P", monospace';
            ctx.fillText('- RESULTS -', CANVAS_WIDTH / 2, CANVAS_HEIGHT / 2 - 25);

            ctx.fillStyle = '#ffffff';
            ctx.fillText(`FINAL SCORE : ${s.stats.score}`, CANVAS_WIDTH / 2, CANVAS_HEIGHT / 2 + 5);
            ctx.fillText(`STAGE REACHED : ${s.stats.stage}`, CANVAS_WIDTH / 2, CANVAS_HEIGHT / 2 + 30);
            ctx.fillText(`SHOTS FIRED : ${s.stats.shotsFired}`, CANVAS_WIDTH / 2, CANVAS_HEIGHT / 2 + 55);
            ctx.fillText(`HIT RATIO : ${accuracy}%`, CANVAS_WIDTH / 2, CANVAS_HEIGHT / 2 + 80);

            if (Math.floor(s.frameCount / 25) % 2 === 0) {
              ctx.fillStyle = '#ffff00';
              ctx.font = '11px "Press Start 2P", monospace';
              ctx.fillText('PRESS ENTER TO RETRY', CANVAS_WIDTH / 2, CANVAS_HEIGHT / 2 + 130);
            }
            ctx.textAlign = 'left';
          }

          ctx.restore();
        }
      }

      animId = requestAnimationFrame(gameLoop);
    };

    animId = requestAnimationFrame(gameLoop);
    return () => cancelAnimationFrame(animId);
  }, [initStars, firePlayerMissile, proceedNextStage, autoFire]);

  // Touch handlers for mobile
  const handleTouchStart = (action: 'left' | 'right' | 'fire') => {
    stateRef.current.touchControls[action] = true;
    if (action === 'fire') {
      if (stateRef.current.gameState === 'title' || stateRef.current.gameState === 'game_over') {
        startNewGame();
      } else {
        firePlayerMissile();
      }
    }
  };

  const handleTouchEnd = (action: 'left' | 'right' | 'fire') => {
    stateRef.current.touchControls[action] = false;
  };

  return (
    <div id="arcade-container" className="flex flex-col items-center justify-center min-h-screen px-2 py-4 bg-[#070714] text-white">
      {/* Top Arcade Header */}
      <header className="w-full max-w-[500px] flex items-center justify-between px-3 py-2 bg-[#0d0d22] border border-[#23234d] rounded-t-lg shadow-lg mb-0">
        <div className="flex items-center gap-2">
          <div className="w-3 h-3 rounded-full bg-red-500 animate-pulse" />
          <span className="font-['Press_Start_2P'] text-[11px] tracking-wider text-[#00e5ff] font-bold">
            STARHIVE • 星巢突擊
          </span>
        </div>

        {/* Quick Toolbar */}
        <div className="flex items-center gap-2">
          <button
            id="toggle-crt-btn"
            onClick={() => setCrtEffect(!crtEffect)}
            className={`p-1.5 rounded transition ${crtEffect ? 'text-[#00e5ff] bg-[#16163b]' : 'text-gray-400 hover:text-white'}`}
            title="切換 CRT 掃描線濾鏡"
          >
            <Tv size={16} />
          </button>
          <button
            id="toggle-mute-btn"
            onClick={toggleMute}
            className="p-1.5 rounded text-gray-300 hover:text-white transition hover:bg-[#16163b]"
            title={isMuted ? '取消靜音 (M)' : '靜音 (M)'}
          >
            {isMuted ? <VolumeX size={16} className="text-red-400" /> : <Volume2 size={16} />}
          </button>
          <button
            id="pause-resume-btn"
            onClick={() => {
              if (stateRef.current.gameState === 'playing') {
                stateRef.current.gameState = 'paused';
                setGameState('paused');
              } else if (stateRef.current.gameState === 'paused') {
                stateRef.current.gameState = 'playing';
                setGameState('playing');
              }
            }}
            disabled={gameState !== 'playing' && gameState !== 'paused'}
            className="p-1.5 rounded text-gray-300 hover:text-white transition hover:bg-[#16163b] disabled:opacity-40"
            title="暫停 / 繼續 (P)"
          >
            {gameState === 'paused' ? <Play size={16} className="text-green-400" /> : <Pause size={16} />}
          </button>
          <button
            id="restart-btn"
            onClick={startNewGame}
            className="p-1.5 rounded text-gray-300 hover:text-white transition hover:bg-[#16163b]"
            title="重新開始遊戲"
          >
            <RotateCcw size={16} />
          </button>
        </div>
      </header>

      {/* Main Canvas Frame with Bezel & Optional CRT Scanlines */}
      <div className="relative w-full max-w-[500px] flex justify-center bg-black border-x border-[#23234d] shadow-[0_0_40px_rgba(0,229,255,0.15)] overflow-hidden">
        <canvas
          id="gameCanvas"
          ref={canvasRef}
          width={CANVAS_WIDTH}
          height={CANVAS_HEIGHT}
          className="block w-full aspect-[480/640] max-h-[72vh] object-contain cursor-crosshair"
          onClick={() => {
            if (stateRef.current.gameState === 'title' || stateRef.current.gameState === 'game_over') {
              startNewGame();
            } else if (stateRef.current.gameState === 'playing') {
              firePlayerMissile();
            }
          }}
        />

        {/* CRT Scanline Filter Overlay */}
        {crtEffect && (
          <div 
            className="pointer-events-none absolute inset-0 z-10"
            style={{
              background: 'linear-gradient(rgba(18, 16, 16, 0) 50%, rgba(0, 0, 0, 0.35) 50%)',
              backgroundSize: '100% 4px',
              boxShadow: 'inset 0 0 50px rgba(0,0,0,0.6)'
            }}
          />
        )}
      </div>

      {/* Bottom Arcade Control Console / HUD */}
      <footer className="w-full max-w-[500px] px-4 py-3 bg-[#0d0d22] border border-[#23234d] rounded-b-lg flex flex-col gap-3">
        {/* Live Status Row */}
        <div className="flex items-center justify-between text-xs font-['Press_Start_2P'] border-b border-[#1b1b3a] pb-2">
          <div className="flex items-center gap-1.5 text-amber-400">
            <Trophy size={14} />
            <span>HI: {stats.highScore}</span>
          </div>
          <div className="text-cyan-400">
            STAGE {stats.stage}
          </div>
          <div className="flex items-center gap-1 text-emerald-400">
            <Crosshair size={13} />
            <span>
              {stats.shotsFired > 0 
                ? `${Math.round((stats.shotsHit / stats.shotsFired) * 100)}%` 
                : '100%'}
            </span>
          </div>
        </div>

        {/* Mobile & Touch Controls (Always available, responsive for touch & click) */}
        <div className="grid grid-cols-3 gap-2 items-center select-none pt-1">
          {/* Left Arrow Button */}
          <button
            id="mobile-left-btn"
            onTouchStart={() => handleTouchStart('left')}
            onTouchEnd={() => handleTouchEnd('left')}
            onMouseDown={() => handleTouchStart('left')}
            onMouseUp={() => handleTouchEnd('left')}
            className="flex items-center justify-center py-3 bg-[#17173b] hover:bg-[#20204d] active:bg-[#00e5ff] active:text-black border border-[#2e2e60] rounded-lg transition font-bold"
          >
            <ArrowLeft size={20} />
          </button>

          {/* Fire / Start Button */}
          <button
            id="mobile-fire-btn"
            onTouchStart={() => handleTouchStart('fire')}
            onTouchEnd={() => handleTouchEnd('fire')}
            onMouseDown={() => handleTouchStart('fire')}
            onMouseUp={() => handleTouchEnd('fire')}
            className="flex items-center justify-center gap-1.5 py-3 bg-[#ff1744] hover:bg-[#ff2e5b] active:bg-white active:text-black rounded-lg transition font-['Press_Start_2P'] text-[11px] tracking-wide text-white shadow-md shadow-red-900/40"
          >
            <Zap size={14} />
            <span>{gameState === 'title' || gameState === 'game_over' ? 'START' : 'FIRE'}</span>
          </button>

          {/* Right Arrow Button */}
          <button
            id="mobile-right-btn"
            onTouchStart={() => handleTouchStart('right')}
            onTouchEnd={() => handleTouchEnd('right')}
            onMouseDown={() => handleTouchStart('right')}
            onMouseUp={() => handleTouchEnd('right')}
            className="flex items-center justify-center py-3 bg-[#17173b] hover:bg-[#20204d] active:bg-[#00e5ff] active:text-black border border-[#2e2e60] rounded-lg transition font-bold"
          >
            <ArrowRight size={20} />
          </button>
        </div>

        {/* Operational Help and Feature Toggles */}
        <div className="flex items-center justify-between text-[11px] text-gray-400 font-sans pt-1">
          <div className="flex items-center gap-1.5">
            <label className="flex items-center gap-1 min-h-11 pr-2 cursor-pointer select-none text-gray-300 hover:text-white">
              <input
                id="auto-fire-checkbox"
                type="checkbox"
                checked={autoFire}
                onChange={e => setAutoFire(e.target.checked)}
                className="accent-[#00e5ff] rounded"
              />
              <Sparkles size={12} className="text-amber-400" />
              <span>自動連續開火</span>
            </label>
          </div>

          <div className="text-[11px] text-gray-400 hidden sm:block">
            <span>[A / D] 或 [← / →] 移動</span> • <span>[空白鍵] 開火</span> • <span>[P] 暫停</span>
          </div>
        </div>
      </footer>
    </div>
  );
};
