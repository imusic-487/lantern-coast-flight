// Flight model for the little mail plane: throttle, stall, banked turns, fuel and damage.
// Deliberately forgiving, but speed is life — slow and steep ends in a stall, and a
// hard arrival bends the airframe whether it is runway, hillside or sea.

import { terrainHeightAt, isOverRunway, RUNWAY } from "./world.js";

export const STALL_SPEED_KT = 54;
export const CRUISE_SPEED_KT = 118;
export const MAX_SPEED_KT = 168;

export function freshPlane() {
  return {
    x: RUNWAY.x, y: RUNWAY.elevation + 4, z: -420,
    headingDeg: 0, pitchDeg: 0, rollDeg: 0,
    speedKt: 0, verticalMs: 0, throttle: 0,
    fuel: 100, damage: 0, gLoad: 1,
    airborne: false, crashed: false, landed: false, stalled: false,
    propAngle: 0, sinkAtTouchdown: 0,
  };
}

export function headingVector(headingDeg) {
  const h = headingDeg * Math.PI / 180;
  return { x: Math.sin(h), z: -Math.cos(h) };
}

export function rightVector(headingDeg) {
  const h = headingDeg * Math.PI / 180;
  return { x: Math.cos(h), z: Math.sin(h) };
}

export function stepFlight(plane, input, dt) {
  if (plane.crashed) return "crashed";
  plane.propAngle += dt * (4 + plane.throttle * 46);

  if (input.throttleUp) plane.throttle = Math.min(1, plane.throttle + dt * 0.55);
  if (input.throttleDown) plane.throttle = Math.max(0, plane.throttle - dt * 0.7);
  if (plane.fuel <= 0) plane.throttle = Math.max(0, plane.throttle - dt * 0.4);
  plane.fuel = Math.max(0, plane.fuel - dt * (0.12 + plane.throttle * plane.throttle * 0.85));

  const authority = Math.min(1, plane.speedKt / 78);
  plane.rollDeg += input.roll * 95 * dt * (0.35 + authority * 0.65);
  if (!input.roll) plane.rollDeg -= plane.rollDeg * Math.min(1, dt * 2.4);
  plane.rollDeg = Math.max(-72, Math.min(72, plane.rollDeg));
  plane.pitchDeg += input.pitch * 34 * dt * (0.3 + authority * 0.7);
  if (!input.pitch && plane.airborne) plane.pitchDeg -= plane.pitchDeg * Math.min(1, dt * 0.9);
  plane.pitchDeg = Math.max(-38, Math.min(32, plane.pitchDeg));

  // Engine thrust fights drag and gravity along the flight path: climb bleeds speed,
  // a dive buys it back. That trade is the whole game.
  const climbRad = plane.pitchDeg * Math.PI / 180;
  const thrust = plane.throttle * 26;
  const drag = 0.0016 * plane.speedKt * plane.speedKt + Math.abs(plane.rollDeg) * 0.045;
  plane.speedKt += (thrust - drag - Math.sin(climbRad) * 19) * dt;
  plane.speedKt = Math.max(0, Math.min(MAX_SPEED_KT + 30, plane.speedKt));

  plane.stalled = plane.airborne && plane.speedKt < STALL_SPEED_KT;
  if (plane.stalled) {
    plane.pitchDeg = Math.max(-34, plane.pitchDeg - dt * 26);
    plane.rollDeg += Math.sin(performance.now() * 0.004) * dt * 14;
  }

  const bankRad = plane.rollDeg * Math.PI / 180;
  plane.gLoad = plane.airborne ? 1 / Math.max(0.34, Math.cos(bankRad)) + Math.max(0, input.pitch) * authority * 0.7 : 1;
  if (plane.gLoad > 3.4) plane.damage = Math.min(100, plane.damage + (plane.gLoad - 3.4) * dt * 7);
  if (plane.airborne) plane.headingDeg = (plane.headingDeg + Math.tan(bankRad) * 26 * authority * dt + 360) % 360;

  const speedMs = plane.speedKt * 0.5144;
  const forward = headingVector(plane.headingDeg);
  const liftSink = plane.airborne ? Math.max(0, (STALL_SPEED_KT + 8 - plane.speedKt)) * 0.16 : 0;
  plane.verticalMs = Math.sin(climbRad) * speedMs - liftSink - (plane.throttle < 0.08 && plane.airborne ? 1.6 : 0);
  plane.x += forward.x * speedMs * dt;
  plane.z += forward.z * speedMs * dt;
  plane.y += plane.verticalMs * dt;

  const ground = Math.max(terrainHeightAt(plane.x, plane.z), 0);
  const floorY = ground + 4;
  if (!plane.airborne) {
    plane.y = floorY;
    plane.verticalMs = 0;
    if (plane.speedKt > 62 && plane.pitchDeg > 4) {
      plane.airborne = true;
      plane.landed = false;
      return "takeoff";
    }
    return "rolling";
  }
  if (plane.y <= floorY) {
    plane.sinkAtTouchdown = plane.verticalMs;
    plane.y = floorY;
    return judgeTouchdown(plane, ground);
  }
  if (plane.y > 2400) { plane.y = 2400; plane.pitchDeg = Math.min(plane.pitchDeg, 0); }
  return "flying";
}

function judgeTouchdown(plane, ground) {
  const onRunway = isOverRunway(plane.x, plane.z);
  const onWater = ground <= 0.5 && !onRunway;
  const gentle = plane.verticalMs > -4.6 && plane.speedKt < 92 && Math.abs(plane.rollDeg) < 16;
  plane.airborne = false;
  plane.pitchDeg = 0;
  plane.rollDeg = 0;
  if (gentle && (onRunway || onWater)) {
    plane.landed = true;
    plane.damage = Math.min(100, plane.damage + Math.max(0, -plane.verticalMs - 2.4) * 5);
    return onRunway ? "landed-runway" : "landed-water";
  }
  plane.crashed = true;
  plane.damage = 100;
  plane.speedKt = 0;
  plane.throttle = 0;
  return "crashed";
}

export function brakeOnGround(plane, dt) {
  if (!plane.airborne) plane.speedKt = Math.max(0, plane.speedKt - dt * 26);
}
