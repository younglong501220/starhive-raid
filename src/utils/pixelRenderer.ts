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

  // Draw single "Comet Dart" fighter (original design)
  private static drawSingleFighter(ctx: CanvasRenderingContext2D, x: number, y: number, frame: number) {
    const px = Math.round(x);
    const py = Math.round(y);

    // Swept arrowhead hull (warm white)
    ctx.fillStyle = '#fff3e0';
    ctx.beginPath();
    ctx.moveTo(px + 16, py - 2);
    ctx.lineTo(px + 26, py + 22);
    ctx.lineTo(px + 16, py + 17);
    ctx.lineTo(px + 6, py + 22);
    ctx.closePath();
    ctx.fill();

    // Side fins (orange)
    ctx.fillStyle = '#ff7a1a';
    ctx.fillRect(px + 2, py + 20, 6, 6);
    ctx.fillRect(px + 24, py + 20, 6, 6);
    ctx.fillRect(px + 15, py + 6, 2, 10);

    // Canopy (violet)
    ctx.fillStyle = '#b388ff';
    ctx.fillRect(px + 14, py + 9, 4, 4);

    // Twin ion thrusters (teal flicker)
    const flameH = (frame % 4 < 2) ? 5 : 8;
    ctx.fillStyle = '#1de9b6';
    ctx.fillRect(px + 9, py + 22, 3, flameH);
    ctx.fillRect(px + 20, py + 22, 3, flameH);
    ctx.fillStyle = '#e0fff7';
    ctx.fillRect(px + 10, py + 22, 1, Math.max(2, flameH - 3));
    ctx.fillRect(px + 21, py + 22, 1, Math.max(2, flameH - 3));
  }

  // Draw Starhive enemy with pulse animation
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

    const pulse = Math.sin(frame * 0.15 + enemy.animFrame) > 0;

    if (enemy.type === 'boss') {
      this.drawCoreWarden(ctx, ox, oy, enemy.health === 1, pulse, frame);
    } else if (enemy.type === 'butterfly') {
      this.drawRayScout(ctx, ox, oy, pulse);
    } else {
      this.drawSparkDrone(ctx, ox, oy, pulse);
    }

    ctx.restore();
  }

  // Core Warden: hexagonal crystal with orbiting shards (turns red-cracked at 1 HP)
  private static drawCoreWarden(
    ctx: CanvasRenderingContext2D,
    x: number,
    y: number,
    isDamaged: boolean,
    pulse: boolean,
    frame: number
  ) {
    const cx = x + 14;
    const cy = y + 11;
    const shell = isDamaged ? '#ff5252' : '#e040fb';
    const inner = isDamaged ? '#ffcdd2' : '#f3e5f5';

    // Hexagon shell
    ctx.fillStyle = shell;
    ctx.beginPath();
    for (let i = 0; i < 6; i++) {
      const a = Math.PI / 6 + (i * Math.PI) / 3;
      const r = pulse ? 11 : 10;
      const hx = cx + Math.cos(a) * r;
      const hy = cy + Math.sin(a) * r;
      if (i === 0) ctx.moveTo(hx, hy); else ctx.lineTo(hx, hy);
    }
    ctx.closePath();
    ctx.fill();

    // Inner core + single eye slit
    ctx.fillStyle = inner;
    ctx.fillRect(cx - 5, cy - 4, 10, 8);
    ctx.fillStyle = '#212121';
    ctx.fillRect(cx - 4, cy - 1, 8, 2);
    if (isDamaged) {
      ctx.fillStyle = '#212121';
      ctx.fillRect(cx + 2, cy - 8, 2, 5);
      ctx.fillRect(cx - 4, cy + 4, 2, 4);
    }

    // Two orbiting shards
    ctx.fillStyle = '#ffd740';
    for (let i = 0; i < 2; i++) {
      const a = frame * 0.12 + i * Math.PI;
      const sx = cx + Math.cos(a) * 15;
      const sy = cy + Math.sin(a) * 6;
      ctx.fillRect(Math.round(sx) - 2, Math.round(sy) - 2, 4, 4);
    }
  }

  // Ray Scout: manta-shaped glider with rippling fins
  private static drawRayScout(
    ctx: CanvasRenderingContext2D,
    x: number,
    y: number,
    pulse: boolean
  ) {
    const finY = pulse ? 4 : 8;

    // Fins
    ctx.fillStyle = '#7c4dff';
    ctx.beginPath();
    ctx.moveTo(x + 12, y + 3);
    ctx.lineTo(x, y + finY + 6);
    ctx.lineTo(x + 8, y + 14);
    ctx.lineTo(x + 16, y + 14);
    ctx.lineTo(x + 24, y + finY + 6);
    ctx.closePath();
    ctx.fill();

    // Body ridge
    ctx.fillStyle = '#b2ff59';
    ctx.fillRect(x + 10, y + 4, 4, 12);

    // Tail
    ctx.fillStyle = '#7c4dff';
    ctx.fillRect(x + 11, y + 16, 2, 6);

    // Eyes
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(x + 7, y + 9, 2, 2);
    ctx.fillRect(x + 15, y + 9, 2, 2);
  }

  // Spark Drone: round orb with three dangling tendrils
  private static drawSparkDrone(
    ctx: CanvasRenderingContext2D,
    x: number,
    y: number,
    pulse: boolean
  ) {
    // Orb
    ctx.fillStyle = '#18ffff';
    ctx.beginPath();
    ctx.arc(x + 12, y + 8, 7, 0, Math.PI * 2);
    ctx.fill();

    // Highlight + visor
    ctx.fillStyle = '#e0f7fa';
    ctx.fillRect(x + 8, y + 4, 3, 3);
    ctx.fillStyle = '#006064';
    ctx.fillRect(x + 8, y + 9, 8, 2);

    // Tendrils (sway)
    ctx.fillStyle = '#ff8a65';
    const sway = pulse ? 1 : -1;
    ctx.fillRect(x + 6 + sway, y + 14, 2, 6);
    ctx.fillRect(x + 11, y + 15, 2, 7);
    ctx.fillRect(x + 16 - sway, y + 14, 2, 6);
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
    ctx.fillStyle = '#fff3e0';
    ctx.beginPath();
    ctx.moveTo(x + 7, y);
    ctx.lineTo(x + 13, y + 12);
    ctx.lineTo(x + 7, y + 9);
    ctx.lineTo(x + 1, y + 12);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = '#ff7a1a';
    ctx.fillRect(x, y + 10, 3, 3);
    ctx.fillRect(x + 11, y + 10, 3, 3);
  }

  // Draw Stage Badges (pennants for 5s, stars for 1s)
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
