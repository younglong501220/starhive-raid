import { Enemy, Player, PowerUp } from '../types';

export class PixelRenderer {
  // Draw player fighter ship
  public static drawPlayer(ctx: CanvasRenderingContext2D, player: Player, frame: number) {
    ctx.save();
    
    // Invulnerability blinking
    if (player.isInvulnerable && Math.floor(frame / 4) % 2 === 0) {
      ctx.globalAlpha = 0.35;
    }

    if (player.isDualFighter) {
      // Draw two ships side-by-side
      this.drawSingleFighter(ctx, player.x - 14, player.y, frame);
      this.drawSingleFighter(ctx, player.x + 14, player.y, frame);
      // Connecting wing bar
      ctx.fillStyle = '#4488ff';
      ctx.fillRect(player.x - 4, player.y + 16, 8, 4);
    } else {
      this.drawSingleFighter(ctx, player.x, player.y, frame);
    }

    // Shield effect
    if (player.shieldActive) {
      ctx.strokeStyle = `rgba(0, 255, 255, ${0.6 + Math.sin(frame * 0.2) * 0.3})`;
      ctx.lineWidth = 2.5;
      ctx.beginPath();
      const radius = player.isDualFighter ? 30 : 20;
      ctx.arc(player.x + player.width / 2, player.y + player.height / 2, radius, 0, Math.PI * 2);
      ctx.stroke();
      // Shield hex nodes
      for (let i = 0; i < 6; i++) {
        const angle = (i * Math.PI) / 3 + frame * 0.05;
        const hx = player.x + player.width / 2 + Math.cos(angle) * radius;
        const hy = player.y + player.height / 2 + Math.sin(angle) * radius;
        ctx.fillStyle = '#ffffff';
        ctx.fillRect(hx - 2, hy - 2, 4, 4);
      }
    }

    ctx.restore();
  }

  // Draw single pixel art fighter
  private static drawSingleFighter(ctx: CanvasRenderingContext2D, x: number, y: number, frame: number) {
    const px = Math.round(x);
    const py = Math.round(y);

    // Fuselage (White)
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(px + 13, py + 4, 6, 22);
    ctx.fillRect(px + 11, py + 12, 10, 10);

    // Main Wings (Blue/Cyan)
    ctx.fillStyle = '#00e5ff';
    ctx.fillRect(px + 4, py + 16, 24, 6);
    ctx.fillRect(px + 7, py + 12, 18, 5);

    // Red wing tips and nose cone
    ctx.fillStyle = '#ff1744';
    ctx.fillRect(px + 14, py - 2, 4, 6); // Nose cone
    ctx.fillRect(px + 1, py + 18, 4, 8);  // Left wingtip
    ctx.fillRect(px + 27, py + 18, 4, 8); // Right wingtip

    // Cockpit glass (Yellow / Gold)
    ctx.fillStyle = '#ffd600';
    ctx.fillRect(px + 14, py + 8, 4, 5);

    // Thruster flame animation (flickering orange/yellow)
    const flameH = (frame % 4 < 2) ? 6 : 9;
    ctx.fillStyle = '#ff9100';
    ctx.fillRect(px + 13, py + 26, 6, flameH);
    ctx.fillStyle = '#ffff00';
    ctx.fillRect(px + 14, py + 26, 4, Math.max(2, flameH - 3));
  }

  // Draw enemy with authentic Galaga shapes & wing animation
  public static drawEnemy(ctx: CanvasRenderingContext2D, enemy: Enemy, frame: number) {
    ctx.save();
    
    // Rotate towards movement direction when diving
    ctx.translate(enemy.x + enemy.width / 2, enemy.y + enemy.height / 2);
    if (enemy.state === 'diving') {
      const angle = (Math.sin(enemy.diveTimer * 0.08) * 0.4) + (enemy.diveType === 'loop' ? enemy.diveTimer * 0.06 : 0);
      ctx.rotate(angle);
    }
    const ox = -enemy.width / 2;
    const oy = -enemy.height / 2;

    const wingFlap = Math.sin(frame * 0.15 + enemy.animFrame) > 0;

    if (enemy.type === 'boss') {
      this.drawBossAlien(ctx, ox, oy, enemy.health === 1, wingFlap);
    } else if (enemy.type === 'butterfly') {
      this.drawButterflyAlien(ctx, ox, oy, wingFlap);
    } else {
      this.drawBeeAlien(ctx, ox, oy, wingFlap);
    }

    ctx.restore();
  }

  // Boss Galaga Alien (Green/Yellow, or Blue when damaged to 1 HP)
  private static drawBossAlien(
    ctx: CanvasRenderingContext2D,
    x: number,
    y: number,
    isDamaged: boolean,
    wingFlap: boolean
  ) {
    const mainColor = isDamaged ? '#2979ff' : '#00e676';
    const subColor = isDamaged ? '#82b1ff' : '#ffea00';
    const darkColor = isDamaged ? '#1a237e' : '#1b5e20';

    // Main Crown / Horns
    ctx.fillStyle = subColor;
    ctx.fillRect(x + 6, y, 4, 6);
    ctx.fillRect(x + 18, y, 4, 6);
    ctx.fillRect(x + 10, y + 2, 8, 4);

    // Head / Eye area
    ctx.fillStyle = mainColor;
    ctx.fillRect(x + 4, y + 6, 20, 10);

    // Eyes
    ctx.fillStyle = '#ff1744';
    ctx.fillRect(x + 7, y + 8, 3, 3);
    ctx.fillRect(x + 18, y + 8, 3, 3);

    // Center jewel / Core
    ctx.fillStyle = isDamaged ? '#ff1744' : '#00e5ff';
    ctx.fillRect(x + 12, y + 9, 4, 4);

    // Thorax & Body
    ctx.fillStyle = darkColor;
    ctx.fillRect(x + 6, y + 16, 16, 6);

    // Claws / Mandibles (Animates slightly)
    ctx.fillStyle = subColor;
    if (wingFlap) {
      ctx.fillRect(x + 1, y + 8, 4, 12);
      ctx.fillRect(x + 23, y + 8, 4, 12);
    } else {
      ctx.fillRect(x + 2, y + 10, 4, 12);
      ctx.fillRect(x + 22, y + 10, 4, 12);
    }
  }

  // Red Butterfly (Mid-tier guard alien)
  private static drawButterflyAlien(
    ctx: CanvasRenderingContext2D,
    x: number,
    y: number,
    wingFlap: boolean
  ) {
    // Antennae
    ctx.fillStyle = '#ffd600';
    ctx.fillRect(x + 6, y, 3, 4);
    ctx.fillRect(x + 15, y, 3, 4);

    // Body
    ctx.fillStyle = '#ff1744';
    ctx.fillRect(x + 8, y + 4, 8, 14);

    // White chest highlight
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(x + 10, y + 6, 4, 4);

    // Flapping Wings
    ctx.fillStyle = '#ff9100';
    if (wingFlap) {
      ctx.fillRect(x + 2, y + 2, 6, 12);
      ctx.fillRect(x + 16, y + 2, 6, 12);
      ctx.fillStyle = '#ffd600';
      ctx.fillRect(x, y + 5, 4, 6);
      ctx.fillRect(x + 20, y + 5, 4, 6);
    } else {
      ctx.fillRect(x + 1, y + 6, 7, 12);
      ctx.fillRect(x + 16, y + 6, 7, 12);
      ctx.fillStyle = '#ffd600';
      ctx.fillRect(x, y + 9, 3, 6);
      ctx.fillRect(x + 21, y + 9, 3, 6);
    }
  }

  // Yellow Bee (Common drone)
  private static drawBeeAlien(
    ctx: CanvasRenderingContext2D,
    x: number,
    y: number,
    wingFlap: boolean
  ) {
    // Body (Yellow with stripes)
    ctx.fillStyle = '#ffd600';
    ctx.fillRect(x + 6, y + 2, 12, 14);
    
    // Red Stinger
    ctx.fillStyle = '#ff1744';
    ctx.fillRect(x + 10, y + 16, 4, 4);

    // Eyes (Cyan)
    ctx.fillStyle = '#00e5ff';
    ctx.fillRect(x + 8, y + 4, 3, 3);
    ctx.fillRect(x + 13, y + 4, 3, 3);

    // Dark stripes
    ctx.fillStyle = '#212121';
    ctx.fillRect(x + 7, y + 9, 10, 2);
    ctx.fillRect(x + 8, y + 13, 8, 2);

    // Wings (Blue translucent flutter)
    ctx.fillStyle = '#00e5ff';
    if (wingFlap) {
      ctx.fillRect(x + 1, y + 3, 5, 8);
      ctx.fillRect(x + 18, y + 3, 5, 8);
    } else {
      ctx.fillRect(x, y + 6, 6, 8);
      ctx.fillRect(x + 18, y + 6, 6, 8);
    }
  }

  // Draw Power-Up Drop
  public static drawPowerUp(ctx: CanvasRenderingContext2D, p: PowerUp, frame: number) {
    ctx.save();
    const bob = Math.sin(frame * 0.15) * 2;
    const px = Math.round(p.x);
    const py = Math.round(p.y + bob);

    // Glowing capsule base
    let bg = '#ffd600';
    let label = '2X';
    if (p.type === 'shield') {
      bg = '#00e5ff';
      label = 'S';
    } else if (p.type === 'speed') {
      bg = '#76ff03';
      label = 'SPD';
    } else if (p.type === 'bomb') {
      bg = '#ff1744';
      label = 'B';
    }

    ctx.fillStyle = bg;
    ctx.strokeStyle = '#ffffff';
    ctx.lineWidth = 1.5;

    // Pill container
    ctx.beginPath();
    ctx.roundRect(px, py, p.width, p.height, 6);
    ctx.fill();
    ctx.stroke();

    // Text symbol
    ctx.fillStyle = '#000000';
    ctx.font = 'bold 10px monospace';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(label, px + p.width / 2, py + p.height / 2);

    ctx.restore();
  }

  // Draw Life indicator ship (mini)
  public static drawMiniFighter(ctx: CanvasRenderingContext2D, x: number, y: number) {
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(x + 5, y + 2, 4, 10);
    ctx.fillStyle = '#00e5ff';
    ctx.fillRect(x + 2, y + 6, 10, 3);
    ctx.fillStyle = '#ff1744';
    ctx.fillRect(x + 6, y, 2, 3);
    ctx.fillRect(x, y + 7, 2, 4);
    ctx.fillRect(x + 12, y + 7, 2, 4);
  }

  // Draw Stage Badge Flag (Galaga style)
  public static drawStageBadges(ctx: CanvasRenderingContext2D, startX: number, y: number, stage: number) {
    let currentX = startX;
    
    // 5-stage flags
    const fiveFlags = Math.floor(stage / 5);
    const singleStars = stage % 5;

    // Draw flags for 5s
    for (let i = 0; i < Math.min(fiveFlags, 5); i++) {
      ctx.fillStyle = '#ff1744';
      ctx.fillRect(currentX, y, 10, 6);
      ctx.fillStyle = '#ffffff';
      ctx.fillRect(currentX + 10, y, 2, 12);
      currentX += 16;
    }

    // Draw stars for 1s
    for (let i = 0; i < singleStars; i++) {
      ctx.fillStyle = '#ffd600';
      ctx.fillRect(currentX + 2, y + 2, 6, 6);
      ctx.fillRect(currentX + 4, y, 2, 10);
      ctx.fillRect(currentX, y + 4, 10, 2);
      currentX += 14;
    }
  }
}
