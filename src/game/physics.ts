import { AI_RIVALS, getGameModeDef } from './catalog.ts';
import { GAME_CONFIG } from './config.ts';
import type {
  AiRival,
  BossEncounter,
  Coin,
  CollisionResult,
  CycloneVariant,
  DifficultyParams,
  GameModeId,
  GhostReplay,
  ObstacleBehavior,
  ObstaclePair,
  Player,
  PowerUpItem,
  PowerUpType,
  SpecialEventItem,
  WindCyclone,
  WindState,
} from './types.ts';

export function clamp(value: number, min: number, max: number): number {
  if (!Number.isFinite(value)) return min;
  if (value < min) return min;
  if (value > max) return max;
  return value;
}

function easeOutQuad(t: number): number {
  return 1 - (1 - t) * (1 - t);
}

export function computeDifficulty(
  score: number,
  gameMode: GameModeId = 'classic',
  difficultyAdjust: 'normal' | 'relaxed' | 'intense' = 'normal',
  survivalSeconds = 0,
  adaptiveDelta = 0,
): DifficultyParams {
  const safeScore = Math.max(0, Number.isFinite(score) ? Math.floor(score) : 0);
  const modeDef = getGameModeDef(gameMode);

  const effectiveScore =
    gameMode === 'survival' || gameMode === 'endless_wind' || gameMode === 'ultimate_endless'
      ? Math.max(safeScore, survivalSeconds * 0.55)
      : gameMode === 'hardcore' || gameMode === 'one_life' || gameMode === 'master_pilot'
        ? safeScore + 12
        : gameMode === 'extreme_cyclone'
          ? safeScore + 8
          : safeScore;

  const linear = clamp(effectiveScore / GAME_CONFIG.DIFFICULTY_MAX_SCORE, 0, 1);
  const level = easeOutQuad(linear);
  const tier = Math.min(6, 1 + Math.floor(effectiveScore / 8));

  const adjSpeed = difficultyAdjust === 'relaxed' ? 0.9 : difficultyAdjust === 'intense' ? 1.1 : 1;
  const adjGap = difficultyAdjust === 'relaxed' ? 16 : difficultyAdjust === 'intense' ? -12 : 0;
  const safeAdapt = clamp(adaptiveDelta, -0.12, 0.1);

  const baseSpeed =
    GAME_CONFIG.INITIAL_SPEED_PX_S +
    (GAME_CONFIG.MAX_SPEED_PX_S - GAME_CONFIG.INITIAL_SPEED_PX_S) * level;
  const speed = clamp(baseSpeed * modeDef.speedMul * adjSpeed * (1 + safeAdapt), 118, 340);

  const baseGap =
    GAME_CONFIG.INITIAL_GAP_HEIGHT -
    (GAME_CONFIG.INITIAL_GAP_HEIGHT - GAME_CONFIG.MIN_GAP_HEIGHT) * level;
  const gapHeight = clamp(baseGap + modeDef.gapBonus + adjGap - safeAdapt * 48, 114, 250);

  const spacing =
    GAME_CONFIG.INITIAL_SPACING_PX -
    (GAME_CONFIG.INITIAL_SPACING_PX - GAME_CONFIG.MIN_SPACING_PX) * level;

  return { level, tier, speed, gapHeight, spacing };
}

export function createInitialPlayer(): Player {
  return {
    x: GAME_CONFIG.PLAYER_X,
    y: GAME_CONFIG.PLAYER_START_Y,
    vy: 0,
    rotation: 0,
    hitboxRadius: GAME_CONFIG.PLAYER_HITBOX_RADIUS,
    squashY: 1,
    wingPhase: 0,
    blinkTimer: 2.2,
    isBlinking: false,
    invulnerableTimer: 0,
    momentumTilt: 0,
    entranceProgress: 0,
  };
}

export function createInitialWind(): WindState {
  return {
    strength: 0.22,
    directionY: 0,
    gustTimer: 0,
    gustForceY: 0,
    label: 'Steady Breeze',
  };
}

export function createInitialBoss(): BossEncounter {
  return {
    id: 0,
    name: 'Tempest Guardian',
    x: GAME_CONFIG.LOGICAL_WIDTH + 90,
    y: 260,
    baseY: 260,
    remainingS: 0,
    durationS: GAME_CONFIG.BOSS_DURATION_S,
    phase: 0,
    pulseCooldown: 2,
    active: false,
    defeatedCount: 0,
  };
}

export function createAiRival(enabled: boolean, seed = 0): AiRival {
  const def = AI_RIVALS[Math.abs(seed) % AI_RIVALS.length];
  return {
    name: def.name,
    designId: def.designId,
    bodyColor: def.bodyColor,
    x: GAME_CONFIG.PLAYER_X - 24,
    y: GAME_CONFIG.PLAYER_START_Y + 34,
    vy: 0,
    rotation: 0,
    score: 0,
    active: enabled,
  };
}

export function applyFlapImpulse(player: Player, sensitivity = 1, liftMul = 1): void {
  const safeSens = clamp(sensitivity, 0.85, 1.2) * clamp(liftMul, 0.96, 1.05);
  player.vy = clamp(
    GAME_CONFIG.FLAP_VELOCITY_PX_S * safeSens,
    GAME_CONFIG.MAX_UP_VELOCITY_PX_S,
    GAME_CONFIG.MAX_DOWN_VELOCITY_PX_S,
  );
  player.squashY = 1.2;
}

export function stepPlayerPhysics(
  player: Player,
  dt: number,
  gravityMul = 1,
  windDirectionY = 0,
  turbulenceAccel = 0,
  isWindSurfing = false,
): void {
  const safeDt = clamp(dt, 0, GAME_CONFIG.MAX_FRAME_DT_S);
  if (player.invulnerableTimer > 0) {
    player.invulnerableTimer = Math.max(0, player.invulnerableTimer - safeDt);
  }
  if (player.entranceProgress < 1) {
    player.entranceProgress = Math.min(1, player.entranceProgress + safeDt * 2.4);
  }
  const effectiveGravity = isWindSurfing ? gravityMul * 0.28 : gravityMul;
  // Subtle aerodynamic vertical air resistance keeps kite feel floaty yet crisp
  const dragAccel = -player.vy * (isWindSurfing ? 2.4 : GAME_CONFIG.AIR_DRAG_Y);
  const netAccel =
    GAME_CONFIG.GRAVITY_PX_S2 * effectiveGravity + dragAccel + (isWindSurfing ? 0 : turbulenceAccel);

  player.vy = clamp(
    player.vy + netAccel * safeDt,
    GAME_CONFIG.MAX_UP_VELOCITY_PX_S,
    GAME_CONFIG.MAX_DOWN_VELOCITY_PX_S,
  );
  player.y += player.vy * safeDt;

  const targetTilt = clamp(windDirectionY * 0.1, -0.14, 0.14);
  player.momentumTilt += (targetTilt - player.momentumTilt) * clamp(safeDt * 6, 0, 1);

  const targetRotation =
    (player.vy < 0
      ? (player.vy / GAME_CONFIG.FLAP_VELOCITY_PX_S) * GAME_CONFIG.ROTATION_UP_MAX
      : clamp(player.vy / GAME_CONFIG.MAX_DOWN_VELOCITY_PX_S, 0, 1) *
        GAME_CONFIG.ROTATION_DOWN_MAX) + player.momentumTilt;

  const rotLerp = clamp(safeDt * GAME_CONFIG.ROTATION_RESPONSE, 0, 1);
  player.rotation += (targetRotation - player.rotation) * rotLerp;

  const squashLerp = clamp(safeDt * 11, 0, 1);
  player.squashY += (1 - player.squashY) * squashLerp;

  player.wingPhase += safeDt * (player.vy < 0 ? 18 : 7.5);
}

/**
 * Believable AI rival kite controller that tracks upcoming safe gate centers smoothly.
 */
export function stepAiRival(
  rival: AiRival,
  obstacles: readonly ObstaclePair[],
  dt: number,
  difficulty: 'easy' | 'normal' | 'hard',
  elapsedTime: number,
): void {
  if (!rival.active) return;
  const nextGate = obstacles.find((o) => o.x + o.width > rival.x - 10);
  const wobble = Math.sin(elapsedTime * 2.2) * (difficulty === 'easy' ? 28 : difficulty === 'hard' ? 10 : 18);
  const targetY = nextGate ? nextGate.gapCenterY + wobble : GAME_CONFIG.PLAYER_START_Y + Math.sin(elapsedTime * 1.4) * 38;
  const responsiveness = difficulty === 'easy' ? 3.2 : difficulty === 'hard' ? 6.8 : 4.8;
  const diff = targetY - rival.y;
  rival.vy += (clamp(diff * responsiveness, -240, 240) - rival.vy) * clamp(dt * 8, 0, 1);
  rival.y = clamp(rival.y + rival.vy * dt, 48, GAME_CONFIG.PLAYFIELD_BOTTOM - 48);
  rival.rotation = clamp(rival.vy / 460, -0.36, 0.42);
}

export function circleIntersectsRect(
  cx: number,
  cy: number,
  radius: number,
  rx: number,
  ry: number,
  rw: number,
  rh: number,
): boolean {
  if (rw <= 0 || rh <= 0 || radius < 0) return false;
  const closestX = clamp(cx, rx, rx + rw);
  const closestY = clamp(cy, ry, ry + rh);
  const dx = cx - closestX;
  const dy = cy - closestY;
  return dx * dx + dy * dy <= radius * radius;
}

const NO_COLLISION: CollisionResult = { collided: false, reason: null };

function testCircleAgainstRectWithContact(
  cx: number,
  cy: number,
  radius: number,
  rx: number,
  ry: number,
  rw: number,
  rh: number,
  obstacleId: number,
  hitPart: 'top_cap' | 'top_shaft' | 'bottom_cap' | 'bottom_shaft',
  hitTime: number,
): CollisionResult | null {
  if (rw <= 0 || rh <= 0 || radius < 0) return null;
  const closestX = clamp(cx, rx, rx + rw);
  const closestY = clamp(cy, ry, ry + rh);
  const dx = cx - closestX;
  const dy = cy - closestY;
  const distSq = dx * dx + dy * dy;
  if (distSq > radius * radius) return null;

  let nx = 0;
  let ny = 0;
  let resolveX = cx;
  let resolveY = cy;

  if (distSq > 1e-8) {
    const dist = Math.sqrt(distSq);
    nx = dx / dist;
    ny = dy / dist;
    resolveX = closestX + nx * radius;
    resolveY = closestY + ny * radius;
  } else {
    // Circle center is inside the rectangle — push out along the shallowest face.
    const penLeft = cx - rx;
    const penRight = rx + rw - cx;
    const penTop = cy - ry;
    const penBottom = ry + rh - cy;
    const minPen = Math.min(penLeft, penRight, penTop, penBottom);
    if (minPen === penLeft) {
      nx = -1;
      resolveX = rx - radius;
    } else if (minPen === penRight) {
      nx = 1;
      resolveX = rx + rw + radius;
    } else if (minPen === penTop) {
      ny = -1;
      resolveY = ry - radius;
    } else {
      ny = 1;
      resolveY = ry + rh + radius;
    }
  }

  return {
    collided: true,
    reason: 'obstacle',
    obstacleId,
    hitPart,
    contactNormalX: nx,
    contactNormalY: ny,
    resolveX,
    resolveY,
    hitTime,
  };
}

function testCircleVsObstacleGeometry(
  cx: number,
  cy: number,
  r: number,
  obsId: number,
  obsX: number,
  obsWidth: number,
  topBottomY: number,
  bottomTopY: number,
  hitTime: number,
): CollisionResult | null {
  if (obsX > cx + r || obsX + obsWidth < cx - r) return null;

  const capH = GAME_CONFIG.OBSTACLE_CAP_HEIGHT;
  const inset = GAME_CONFIG.OBSTACLE_SHAFT_INSET;
  const shaftX = obsX + inset;
  const shaftW = Math.max(0, obsWidth - inset * 2);

  // Upper cap (full rendered width)
  const topCapTop = Math.max(GAME_CONFIG.CEILING_Y, topBottomY - capH);
  const topCapH = topBottomY - topCapTop;
  if (topCapH > 0) {
    const hit = testCircleAgainstRectWithContact(
      cx, cy, r, obsX, topCapTop, obsWidth, topCapH, obsId, 'top_cap', hitTime,
    );
    if (hit) return hit;
  }

  // Upper shaft (recessed by OBSTACLE_SHAFT_INSET on each side)
  const topShaftH = topCapTop - GAME_CONFIG.CEILING_Y;
  if (topShaftH > 0) {
    const hit = testCircleAgainstRectWithContact(
      cx, cy, r, shaftX, GAME_CONFIG.CEILING_Y, shaftW, topShaftH, obsId, 'top_shaft', hitTime,
    );
    if (hit) return hit;
  }

  // Lower cap (full rendered width)
  const botCapBottom = Math.min(GAME_CONFIG.PLAYFIELD_BOTTOM, bottomTopY + capH);
  const botCapH = botCapBottom - bottomTopY;
  if (botCapH > 0) {
    const hit = testCircleAgainstRectWithContact(
      cx, cy, r, obsX, bottomTopY, obsWidth, botCapH, obsId, 'bottom_cap', hitTime,
    );
    if (hit) return hit;
  }

  // Lower shaft (recessed by OBSTACLE_SHAFT_INSET on each side)
  const botShaftH = GAME_CONFIG.PLAYFIELD_BOTTOM - botCapBottom;
  if (botShaftH > 0) {
    const hit = testCircleAgainstRectWithContact(
      cx, cy, r, shaftX, botCapBottom, shaftW, botShaftH, obsId, 'bottom_shaft', hitTime,
    );
    if (hit) return hit;
  }

  return null;
}

export function checkBoundaryCollision(player: Player): CollisionResult {
  if (player.y + player.hitboxRadius >= GAME_CONFIG.PLAYFIELD_BOTTOM) {
    return {
      collided: true,
      reason: 'ground',
      contactNormalX: 0,
      contactNormalY: -1,
      resolveX: player.x,
      resolveY: GAME_CONFIG.PLAYFIELD_BOTTOM - player.hitboxRadius,
    };
  }
  if (player.y - player.hitboxRadius <= GAME_CONFIG.CEILING_Y) {
    return {
      collided: true,
      reason: 'ceiling',
      contactNormalX: 0,
      contactNormalY: 1,
      resolveX: player.x,
      resolveY: GAME_CONFIG.CEILING_Y + player.hitboxRadius,
    };
  }
  return NO_COLLISION;
}

export function checkObstacleCollision(
  player: Player,
  obstacles: readonly ObstaclePair[],
): CollisionResult {
  if (player.invulnerableTimer > 0) {
    return NO_COLLISION;
  }
  const r = player.hitboxRadius;

  for (let i = 0; i < obstacles.length; i += 1) {
    const obs = obstacles[i];
    if (!obs.solid) continue;
    const hit = testCircleVsObstacleGeometry(
      player.x,
      player.y,
      r,
      obs.id,
      obs.x,
      obs.width,
      obs.topBottomY,
      obs.bottomTopY,
      1,
    );
    if (hit) return hit;
  }
  return NO_COLLISION;
}

/**
 * Continuous (substepped) collision check between previous and current player/obstacle
 * positions so high-speed flight, low frame rates, or moving gates cannot tunnel through
 * solid columns or caps. Zero per-frame heap allocations on the no-hit path.
 */
export function checkObstacleCollisionSwept(
  prevPlayerX: number,
  prevPlayerY: number,
  currPlayerX: number,
  currPlayerY: number,
  playerRadius: number,
  invulnerableTimer: number,
  obstacles: readonly ObstaclePair[],
  prevObstacleXs: readonly number[],
  prevTopBottomYs: readonly number[],
  prevBottomTopYs: readonly number[],
): CollisionResult {
  if (invulnerableTimer > 0) {
    return NO_COLLISION;
  }
  const r = playerRadius;
  const maxStepDist = Math.max(3.5, r * 0.4);
  let earliestHit: CollisionResult | null = null;

  for (let i = 0; i < obstacles.length; i += 1) {
    const obs = obstacles[i];
    if (!obs.solid) continue;

    const pObsX = i < prevObstacleXs.length ? prevObstacleXs[i] : obs.x;
    const pTopY = i < prevTopBottomYs.length ? prevTopBottomYs[i] : obs.topBottomY;
    const pBotY = i < prevBottomTopYs.length ? prevBottomTopYs[i] : obs.bottomTopY;

    // Fast broad-phase X rejection over the full swept interval.
    const sweepObsMinX = Math.min(pObsX, obs.x);
    const sweepObsMaxX = Math.max(pObsX, obs.x) + obs.width;
    const sweepPlayerMinX = Math.min(prevPlayerX, currPlayerX) - r;
    const sweepPlayerMaxX = Math.max(prevPlayerX, currPlayerX) + r;
    if (sweepObsMinX > sweepPlayerMaxX || sweepObsMaxX < sweepPlayerMinX) continue;

    const relDx = (currPlayerX - prevPlayerX) - (obs.x - pObsX);
    const relDyTop = (currPlayerY - prevPlayerY) - (obs.topBottomY - pTopY);
    const relDyBot = (currPlayerY - prevPlayerY) - (obs.bottomTopY - pBotY);
    const maxDisp = Math.max(Math.hypot(relDx, relDyTop), Math.hypot(relDx, relDyBot));
    const steps = Math.max(1, Math.min(48, Math.ceil(maxDisp / maxStepDist)));

    for (let s = 0; s <= steps; s += 1) {
      const t = s / steps;
      if (earliestHit && earliestHit.hitTime !== undefined && t >= earliestHit.hitTime) {
        break;
      }
      const px = prevPlayerX + (currPlayerX - prevPlayerX) * t;
      const py = prevPlayerY + (currPlayerY - prevPlayerY) * t;
      const ox = pObsX + (obs.x - pObsX) * t;
      const topY = pTopY + (obs.topBottomY - pTopY) * t;
      const botY = pBotY + (obs.bottomTopY - pBotY) * t;

      const hit = testCircleVsObstacleGeometry(px, py, r, obs.id, ox, obs.width, topY, botY, t);
      if (hit) {
        // Compute a safe final non-penetrating pose relative to the obstacle's end-of-step X
        // if the player swept past the leading face during this frame.
        if (px <= ox + 2) {
          const safeY = clamp(
            py,
            GAME_CONFIG.CEILING_Y + r,
            GAME_CONFIG.PLAYFIELD_BOTTOM - r,
          );
          hit.resolveX = Math.min(currPlayerX, obs.x - r);
          hit.resolveY = safeY;
          hit.contactNormalX = -1;
          hit.contactNormalY = 0;
        }
        earliestHit = hit;
        break;
      }
    }
  }

  return earliestHit ?? NO_COLLISION;
}

/**
 * Push a player cleanly flush outside the contacted solid obstacle face so the player
 * never stays visually embedded in or beyond a pipe after contact.
 */
export function resolveObstacleContact(
  player: Player,
  hit: CollisionResult,
  obstacles: readonly ObstaclePair[],
): void {
  if (!hit.collided || hit.reason !== 'obstacle') return;
  const r = player.hitboxRadius;
  const obs = obstacles.find((o) => o.id === hit.obstacleId);
  if (!obs) {
    if (hit.resolveY !== undefined) {
      player.y = clamp(hit.resolveY, GAME_CONFIG.CEILING_Y + r, GAME_CONFIG.PLAYFIELD_BOTTOM - r);
    }
    return;
  }

  const nx = hit.contactNormalX ?? 0;
  const ny = hit.contactNormalY ?? 0;

  // Vertical face contact (hitting bottom of upper cap or top of lower cap)
  if (Math.abs(ny) >= Math.abs(nx)) {
    if (hit.hitPart === 'top_cap' || hit.hitPart === 'top_shaft') {
      player.y = clamp(obs.topBottomY + r, GAME_CONFIG.CEILING_Y + r, GAME_CONFIG.PLAYFIELD_BOTTOM - r);
    } else if (hit.hitPart === 'bottom_cap' || hit.hitPart === 'bottom_shaft') {
      player.y = clamp(obs.bottomTopY - r, GAME_CONFIG.CEILING_Y + r, GAME_CONFIG.PLAYFIELD_BOTTOM - r);
    } else if (hit.resolveY !== undefined) {
      player.y = clamp(hit.resolveY, GAME_CONFIG.CEILING_Y + r, GAME_CONFIG.PLAYFIELD_BOTTOM - r);
    }
    return;
  }

  // Horizontal side contact — push vertically into the gap only if barely grazing the lip;
  // otherwise keep the player's Y at impact and stop horizontal penetration by shifting obs.x forward.
  if (hit.hitPart === 'top_cap' && player.y > obs.topBottomY - 6) {
    player.y = clamp(obs.topBottomY + r, GAME_CONFIG.CEILING_Y + r, GAME_CONFIG.PLAYFIELD_BOTTOM - r);
  } else if (hit.hitPart === 'bottom_cap' && player.y < obs.bottomTopY + 6) {
    player.y = clamp(obs.bottomTopY - r, GAME_CONFIG.CEILING_Y + r, GAME_CONFIG.PLAYFIELD_BOTTOM - r);
  } else if (nx < 0) {
    // Player hit the leading (left) face — prevent overlapping past the front edge.
    const overlap = player.x + r - obs.x;
    if (overlap > 0 && obs.x > player.x - obs.width) {
      obs.x = player.x + r;
    }
  }
}

/**
 * Determine safe bounce velocity for soft-bounce modes (Zen, Practice, Time Attack, Coin Rush, Treasure Hunt).
 * Bounces downward off upper columns and upward off lower columns.
 */
export function resolveBounceVelocity(hit: CollisionResult): number {
  if (hit.hitPart === 'top_cap' || hit.hitPart === 'top_shaft' || (hit.contactNormalY ?? 0) > 0.35) {
    return 175;
  }
  return -210;
}

/**
 * Compute the lowest Y center a falling/tumbled kite may reach so it rests cleanly on
 * the ground terrace or on top of any solid lower gate cap directly beneath it.
 */
export function computeTumbleFloorY(
  player: Player,
  obstacles: readonly ObstaclePair[],
): number {
  const r = player.hitboxRadius;
  let floorY = GAME_CONFIG.PLAYFIELD_BOTTOM - r;
  for (let i = 0; i < obstacles.length; i += 1) {
    const obs = obstacles[i];
    if (!obs.solid) continue;
    if (obs.x > player.x + r || obs.x + obs.width < player.x - r) continue;
    // If the kite is above the top face of the lower gate cap, stop cleanly on top of the cap.
    if (player.y <= obs.bottomTopY - r + 4) {
      floorY = Math.min(floorY, obs.bottomTopY - r);
    }
  }
  return floorY;
}

export function computeSafeGapBounds(gapHeight: number): { minY: number; maxY: number } {
  const safeGap = clamp(gapHeight, 114, 250);
  const halfGap = safeGap / 2;
  const minY = GAME_CONFIG.CEILING_Y + GAME_CONFIG.GAP_SAFE_TOP_MARGIN + halfGap;
  const maxY = GAME_CONFIG.PLAYFIELD_BOTTOM - GAME_CONFIG.GAP_SAFE_BOTTOM_MARGIN - halfGap;
  if (minY > maxY) {
    const mid = (GAME_CONFIG.CEILING_Y + GAME_CONFIG.PLAYFIELD_BOTTOM) / 2;
    return { minY: mid, maxY: mid };
  }
  return { minY, maxY };
}

export function isGapTransitionReachable(
  prevGapCenterY: number,
  candidateGapCenterY: number,
  difficulty: DifficultyParams,
): boolean {
  const maxDeltaAllowed =
    GAME_CONFIG.MAX_GAP_DELTA_Y_INITIAL +
    (GAME_CONFIG.MAX_GAP_DELTA_Y_MAX - GAME_CONFIG.MAX_GAP_DELTA_Y_INITIAL) * difficulty.level;
  const deltaY = candidateGapCenterY - prevGapCenterY;
  if (Math.abs(deltaY) > maxDeltaAllowed) return false;

  const travelTimeS = Math.max(0.25, difficulty.spacing / difficulty.speed);
  const singleHopRise =
    (GAME_CONFIG.FLAP_VELOCITY_PX_S * GAME_CONFIG.FLAP_VELOCITY_PX_S) / (2 * GAME_CONFIG.GRAVITY_PX_S2);
  const climbEnvelope = singleHopRise * (travelTimeS / 0.28) * GAME_CONFIG.REACHABILITY_CLIMB_FACTOR;
  const dropEnvelope = 0.5 * GAME_CONFIG.GRAVITY_PX_S2 * travelTimeS * travelTimeS * GAME_CONFIG.REACHABILITY_DROP_FACTOR;

  if (deltaY < 0 && Math.abs(deltaY) > climbEnvelope) return false;
  if (deltaY > 0 && deltaY > dropEnvelope) return false;
  return true;
}

export function buildObstaclePair(
  id: number,
  x: number,
  gapCenterY: number,
  gapHeight: number,
  styleVariant: number,
  behavior: ObstacleBehavior = 'static',
  rng: () => number = Math.random,
): ObstaclePair {
  const safeGap = clamp(gapHeight, 114, 250);
  const { minY, maxY } = computeSafeGapBounds(safeGap);
  const safeCenter = clamp(gapCenterY, minY, maxY);
  const halfGap = safeGap / 2;

  return {
    id,
    x,
    width: GAME_CONFIG.OBSTACLE_WIDTH,
    gapCenterY: safeCenter,
    baseGapCenterY: safeCenter,
    gapHeight: safeGap,
    topBottomY: safeCenter - halfGap,
    bottomTopY: safeCenter + halfGap,
    scored: false,
    styleVariant: Math.abs(Math.floor(styleVariant)) % 3,
    clearFlash: 0,
    behavior,
    motionPhase: rng() * Math.PI * 2,
    motionAmplitude: behavior === 'moving' ? 28 + rng() * 18 : 0,
    motionSpeed: behavior === 'moving' ? 1.4 + rng() * 0.7 : 0,
    alpha: 1,
    solid: true,
    isBonusGate: behavior === 'bonus',
  };
}

export function updateObstacleBehavior(obs: ObstaclePair, elapsedTime: number): void {
  if (obs.behavior === 'moving') {
    const { minY, maxY } = computeSafeGapBounds(obs.gapHeight);
    const wave = Math.sin(elapsedTime * obs.motionSpeed + obs.motionPhase) * obs.motionAmplitude;
    obs.gapCenterY = clamp(obs.baseGapCenterY + wave, minY, maxY);
    obs.topBottomY = obs.gapCenterY - obs.gapHeight / 2;
    obs.bottomTopY = obs.gapCenterY + obs.gapHeight / 2;
  } else if (obs.behavior === 'phasing') {
    const wave = 0.5 + 0.5 * Math.sin(elapsedTime * 2.1 + obs.motionPhase);
    if (wave < 0.25) {
      obs.alpha = 0.28 + wave * 0.5;
      obs.solid = false;
    } else {
      obs.alpha = clamp(0.65 + (wave - 0.25) * 0.48, 0.65, 1);
      obs.solid = true;
    }
  } else {
    obs.alpha = 1;
    obs.solid = true;
  }
}

export function pickObstacleBehavior(
  score: number,
  gameMode: GameModeId,
  rng: () => number,
): ObstacleBehavior {
  if (gameMode === 'zen' || gameMode === 'practice') return 'static';
  const r = rng();
  if ((gameMode === 'mystery' || gameMode === 'festival' || gameMode === 'coin_rush') && r < 0.14) {
    return 'bonus';
  }
  const threshold = gameMode === 'hardcore' || gameMode === 'challenge' || gameMode === 'one_life' ? 2 : 6;
  if (score < threshold) return r < 0.08 && score >= 3 ? 'bonus' : 'static';

  if (gameMode === 'hardcore' || gameMode === 'one_life') {
    if (r < 0.32) return 'moving';
    if (r < 0.52) return 'phasing';
    if (r < 0.72) return 'rotating';
    return 'static';
  }
  if (gameMode === 'challenge' || gameMode === 'mystery') {
    if (r < 0.34) return 'moving';
    if (r < 0.52) return 'rotating';
    if (r < 0.66 && score >= 6) return 'phasing';
    if (r < 0.78) return 'bonus';
    return 'static';
  }
  if (score >= 16 && r < 0.22) return 'moving';
  if (score >= 22 && r >= 0.22 && r < 0.32) return 'phasing';
  if (score >= 12 && r >= 0.32 && r < 0.44) return 'rotating';
  if (score >= 10 && r >= 0.44 && r < 0.52) return 'bonus';
  return 'static';
}

export function generateNextObstacle(
  prev: ObstaclePair | null,
  difficulty: DifficultyParams,
  id: number,
  spawnX: number,
  rng: () => number = Math.random,
  gameMode: GameModeId = 'classic',
  score = 0,
): ObstaclePair {
  const safeGap = clamp(difficulty.gapHeight, 114, 250);
  const { minY, maxY } = computeSafeGapBounds(safeGap);
  const midY = (minY + maxY) / 2;
  const styleVariant = Math.floor(rng() * 3);
  const behavior = prev ? pickObstacleBehavior(score, gameMode, rng) : 'static';

  if (!prev) {
    const gentleOffset = (rng() - 0.5) * 90;
    return buildObstaclePair(id, spawnX, midY + gentleOffset, safeGap, styleVariant, 'static', rng);
  }

  const maxDelta =
    GAME_CONFIG.MAX_GAP_DELTA_Y_INITIAL +
    (GAME_CONFIG.MAX_GAP_DELTA_Y_MAX - GAME_CONFIG.MAX_GAP_DELTA_Y_INITIAL) * difficulty.level;

  for (let attempt = 0; attempt < GAME_CONFIG.MAX_GENERATION_ATTEMPTS; attempt += 1) {
    const rawDelta = (rng() * 2 - 1) * maxDelta;
    const candidateY = prev.baseGapCenterY + rawDelta;
    if (candidateY < minY || candidateY > maxY) continue;
    if (Math.abs(candidateY - prev.baseGapCenterY) < 18 && maxY - minY > 80) continue;
    if (isGapTransitionReachable(prev.baseGapCenterY, candidateY, difficulty)) {
      return buildObstaclePair(id, spawnX, candidateY, safeGap, styleVariant, behavior, rng);
    }
  }

  const towardCenter = (midY - prev.baseGapCenterY) * 0.45;
  const fallbackY = clamp(prev.baseGapCenterY + towardCenter, minY, maxY);
  return buildObstaclePair(id, spawnX, fallbackY, safeGap, styleVariant, behavior, rng);
}

export function isObstacleScoreEligible(
  player: Player,
  obstacle: ObstaclePair,
  isPlayingAndAlive: boolean,
): boolean {
  if (!isPlayingAndAlive || obstacle.scored) return false;
  return player.x > obstacle.x + obstacle.width;
}

export function isCenterDriftPass(playerY: number, obstacle: ObstaclePair): boolean {
  if (!Number.isFinite(playerY)) return false;
  return Math.abs(playerY - obstacle.gapCenterY) <= GAME_CONFIG.CENTER_DRIFT_TOLERANCE_PX;
}

export function createAmbientMotes(
  count: number = GAME_CONFIG.AMBIENT_MOTE_COUNT,
): { nx: number; ny: number; size: number; speedMul: number; driftPhase: number; alpha: number }[] {
  const safeCount = Math.max(0, Math.min(36, Math.floor(count)));
  return Array.from({ length: safeCount }, (_, i) => ({
    nx: (i * 0.61803398875) % 1,
    ny: 0.08 + ((i * 0.38196601125) % 0.78),
    size: 1.4 + (i % 3) * 0.85,
    speedMul: 0.14 + (i % 4) * 0.06,
    driftPhase: i * 1.15,
    alpha: 0.24 + (i % 3) * 0.11,
  }));
}

export function spawnCoinArc(
  prevGate: ObstaclePair | null,
  nextGate: ObstaclePair,
  startId: number,
  rng: () => number = Math.random,
): Coin[] {
  if (rng() > GAME_CONFIG.COIN_SPAWN_CHANCE) return [];
  const coins: Coin[] = [];
  if (prevGate && rng() < 0.62) {
    const span = nextGate.x - (prevGate.x + prevGate.width);
    if (span >= 110) {
      for (let i = 0; i < 3; i += 1) {
        const t = (i + 1) / 4;
        const x = prevGate.x + prevGate.width + span * t;
        const y = prevGate.gapCenterY + (nextGate.gapCenterY - prevGate.gapCenterY) * t;
        const arcOffset = -Math.sin(t * Math.PI) * 18;
        coins.push({
          id: startId + i,
          x,
          y: clamp(y + arcOffset, 64, GAME_CONFIG.PLAYFIELD_BOTTOM - 64),
          baseY: clamp(y + arcOffset, 64, GAME_CONFIG.PLAYFIELD_BOTTOM - 64),
          radius: GAME_CONFIG.COIN_RADIUS,
          value: 1,
          phase: rng() * Math.PI * 2 + i * 0.5,
          collected: false,
          magnetized: false,
        });
      }
      return coins;
    }
  }
  coins.push({
    id: startId,
    x: nextGate.x + nextGate.width * 0.5,
    y: nextGate.gapCenterY,
    baseY: nextGate.gapCenterY,
    radius: GAME_CONFIG.COIN_RADIUS,
    value: rng() < 0.14 ? 3 : 1,
    phase: rng() * Math.PI * 2,
    collected: false,
    magnetized: false,
  });
  return coins;
}

const POWERUP_POOL: readonly PowerUpType[] = [
  'shield', 'wind_boost', 'magnet', 'slow_mo', 'double_coins',
];

export function maybeCreatePowerUp(
  prevGate: ObstaclePair | null,
  nextGate: ObstaclePair,
  score: number,
  id: number,
  rng: () => number = Math.random,
  allowPowerUps = true,
): PowerUpItem | null {
  if (!allowPowerUps || !prevGate || score < GAME_CONFIG.POWERUP_START_SCORE) return null;
  if (rng() > GAME_CONFIG.POWERUP_SPAWN_CHANCE) return null;
  const span = nextGate.x - (prevGate.x + prevGate.width);
  if (span < 120) return null;
  const type = POWERUP_POOL[Math.floor(rng() * POWERUP_POOL.length)];
  const x = prevGate.x + prevGate.width + span * 0.5;
  const y = clamp(
    (prevGate.gapCenterY + nextGate.gapCenterY) * 0.5 + (rng() - 0.5) * 40,
    88,
    GAME_CONFIG.PLAYFIELD_BOTTOM - 88,
  );
  return {
    id, type, x, y, baseY: y,
    radius: GAME_CONFIG.POWERUP_RADIUS,
    phase: rng() * Math.PI * 2,
    collected: false,
  };
}

export function maybeCreateSpecialEvent(
  prevGate: ObstaclePair | null,
  nextGate: ObstaclePair,
  score: number,
  id: number,
  gameMode: GameModeId,
  rng: () => number = Math.random,
): SpecialEventItem | null {
  if (!prevGate || score < 2) return null;
  const chance =
    gameMode === 'treasure_hunt'
      ? 0.72
      : gameMode === 'coin_rush' || gameMode === 'mystery' || gameMode === 'festival' || gameMode === 'ultimate_endless'
        ? 0.48
        : GAME_CONFIG.EVENT_SPAWN_CHANCE;
  if (rng() > chance) return null;
  const span = nextGate.x - (prevGate.x + prevGate.width);
  if (span < 130) return null;

  const r = rng();
  const kind: SpecialEventItem['kind'] =
    r < 0.2 ? 'treasure_chest'
      : r < 0.34 ? 'flying_ring'
        : r < 0.48 ? 'mystery_box'
          : r < 0.6 ? 'boost_current'
            : r < 0.7 ? 'safe_zone'
              : r < 0.8 ? 'blueprint'
                : r < 0.88 ? 'portal'
                  : r < 0.94 ? 'secret_symbol'
                    : 'secret_lotus';
  const x = prevGate.x + prevGate.width + span * 0.5;
  const y = clamp(
    (prevGate.gapCenterY + nextGate.gapCenterY) * 0.5 + (rng() - 0.5) * 34,
    92,
    GAME_CONFIG.PLAYFIELD_BOTTOM - 92,
  );
  return {
    id,
    kind,
    x,
    y,
    baseY: y,
    radius: kind === 'flying_ring' || kind === 'portal' ? 24 : 18,
    phase: rng() * Math.PI * 2,
    collected: false,
  };
}

/**
 * Extended existing wind cyclone system (NO duplicate cyclone engine).
 * Adds `extreme` boss-tier cyclone variant alongside `standard`, `wide`, `gust`, `storm`.
 */
export function maybeCreateWindCyclone(
  prevGate: ObstaclePair | null,
  nextGate: ObstaclePair,
  score: number,
  difficulty: DifficultyParams,
  id: number,
  rng: () => number = Math.random,
  gameMode: GameModeId = 'classic',
): WindCyclone | null {
  const modeDef = getGameModeDef(gameMode);
  const startScore =
    gameMode === 'extreme_cyclone'
      ? 1
      : gameMode === 'hardcore' || gameMode === 'challenge' || gameMode === 'one_life'
        ? Math.max(3, GAME_CONFIG.CYCLONE_START_SCORE - 4)
        : GAME_CONFIG.CYCLONE_START_SCORE;

  if (!prevGate || score < startScore) return null;

  const spanClearance = nextGate.x - (prevGate.x + prevGate.width);
  if (spanClearance < GAME_CONFIG.CYCLONE_RADIUS_X * 2 + 52) return null;

  const baseChance =
    GAME_CONFIG.CYCLONE_SPAWN_CHANCE_INITIAL +
    (GAME_CONFIG.CYCLONE_SPAWN_CHANCE_MAX - GAME_CONFIG.CYCLONE_SPAWN_CHANCE_INITIAL) * difficulty.level;
  const chance = clamp(baseChance * modeDef.cycloneMul, 0, 0.9);
  if (rng() > chance) return null;

  const midX = prevGate.x + prevGate.width + spanClearance * 0.5;
  const rawMidY = (prevGate.gapCenterY + nextGate.gapCenterY) * 0.5;
  const rRoll = rng();
  let variant: CycloneVariant = 'standard';
  if ((score >= 12 && (gameMode === 'extreme_cyclone' || gameMode === 'master_pilot' || score >= 28)) && rRoll < 0.08) {
    variant = 'giant';
  } else if ((score >= 30 || gameMode === 'extreme_cyclone') && rRoll < 0.2) {
    variant = 'extreme';
  } else if ((score >= 22 || gameMode === 'extreme_cyclone') && rRoll < 0.38) {
    variant = 'storm';
  } else if (score >= 16 && rRoll < 0.58) {
    variant = 'gust';
  } else if (score >= 12 && rRoll < 0.76) {
    variant = 'wide';
  }

  const radiusX =
    variant === 'giant' ? GAME_CONFIG.CYCLONE_RADIUS_X + 20
      : variant === 'extreme' ? GAME_CONFIG.CYCLONE_RADIUS_X + 14
        : variant === 'wide' ? GAME_CONFIG.CYCLONE_RADIUS_X + 12
          : GAME_CONFIG.CYCLONE_RADIUS_X;
  const radiusY =
    variant === 'giant' ? GAME_CONFIG.CYCLONE_RADIUS_Y + 34
      : variant === 'extreme' ? GAME_CONFIG.CYCLONE_RADIUS_Y + 24
        : variant === 'storm' ? GAME_CONFIG.CYCLONE_RADIUS_Y + 18
          : GAME_CONFIG.CYCLONE_RADIUS_Y;

  const minY = GAME_CONFIG.CEILING_Y + radiusY + 24;
  const maxY = GAME_CONFIG.PLAYFIELD_BOTTOM - radiusY - 24;
  const y = clamp(rawMidY + (rng() - 0.5) * 44, minY, maxY);

  const direction: 'up' | 'down' = rng() < 0.5 ? 'up' : 'down';
  const variantForceMul =
    variant === 'giant' ? 1.32
      : variant === 'extreme' ? 1.28
        : variant === 'storm' ? 1.18
          : variant === 'gust' ? 1.1
            : 1;
  const rawStrength =
    (GAME_CONFIG.CYCLONE_MIN_FORCE_PX_S2 +
      (GAME_CONFIG.CYCLONE_MAX_FORCE_PX_S2 - GAME_CONFIG.CYCLONE_MIN_FORCE_PX_S2) * difficulty.level) *
    variantForceMul;
  const strength = Math.min(GAME_CONFIG.CYCLONE_MAX_FORCE_PX_S2 + 105, rawStrength);

  return {
    id, x: midX, y, baseY: y, radiusX, radiusY, direction, variant,
    forceY: direction === 'up' ? -strength : strength,
    phase: rng() * Math.PI * 2,
    entered: false, survivedRewarded: false,
    swayAmp: variant === 'giant' ? 24 : variant === 'extreme' ? 30 : variant === 'storm' || variant === 'gust' ? 22 : 0,
    swaySpeed: variant === 'giant' ? 2.1 : variant === 'extreme' ? 2.8 : variant === 'storm' ? 2.4 : 1.5,
  };
}

export function isInsideCyclone(playerX: number, playerY: number, cyclone: WindCyclone): boolean {
  if (!Number.isFinite(playerX) || !Number.isFinite(playerY)) return false;
  const dx = (playerX - cyclone.x) / Math.max(1, cyclone.radiusX);
  const dy = (playerY - cyclone.y) / Math.max(1, cyclone.radiusY);
  return dx * dx + dy * dy <= 1;
}

export function computeCycloneForceY(
  player: Player,
  cyclones: readonly WindCyclone[],
  shieldProtects = false,
): { forceY: number; direction: 'up' | 'down' | null; enteredCyclone: WindCyclone | null } {
  let forceY = 0;
  let direction: 'up' | 'down' | null = null;
  let enteredCyclone: WindCyclone | null = null;

  for (let i = 0; i < cyclones.length; i += 1) {
    const c = cyclones[i];
    if (isInsideCyclone(player.x, player.y, c)) {
      if (!shieldProtects) {
        forceY += c.forceY;
      }
      direction = c.direction;
      if (!c.entered) enteredCyclone = c;
    }
  }
  return {
    forceY: clamp(forceY, -(GAME_CONFIG.CYCLONE_MAX_FORCE_PX_S2 + 95), GAME_CONFIG.CYCLONE_MAX_FORCE_PX_S2 + 95),
    direction,
    enteredCyclone,
  };
}

export function sampleGhostAtTime(
  ghost: GhostReplay | null,
  runTimeS: number,
): { y: number; rotation: number } | null {
  if (!ghost || ghost.samples.length < 2 || !Number.isFinite(runTimeS)) return null;
  const samples = ghost.samples;
  if (runTimeS <= samples[0].t) return { y: samples[0].y, rotation: samples[0].r };
  const last = samples[samples.length - 1];
  if (runTimeS >= last.t) return null;

  let lo = 0;
  let hi = samples.length - 2;
  while (lo <= hi) {
    const mid = (lo + hi) >> 1;
    if (samples[mid].t <= runTimeS && samples[mid + 1].t >= runTimeS) {
      const a = samples[mid];
      const b = samples[mid + 1];
      const span = Math.max(0.001, b.t - a.t);
      const frac = clamp((runTimeS - a.t) / span, 0, 1);
      return { y: a.y + (b.y - a.y) * frac, rotation: a.r + (b.r - a.r) * frac };
    }
    if (samples[mid].t < runTimeS) lo = mid + 1;
    else hi = mid - 1;
  }
  return null;
}
