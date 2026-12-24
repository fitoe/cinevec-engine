/**
 * @cinevec/engine — Standard BVH Mocap Parser & 2D Skeleton Retargeter (v24.0)
 *
 * Imports standard `.bvh` motion capture files (Adobe Mixamo, CMU Mocap, Bandai Namco)
 * and retargets 3D joint Euler tracks into 2D pure-vector character keyframe clips
 * with mathematical Foot-Contact Grounding (zero floating feet!) and anatomical locks.
 */

const DEG = Math.PI / 180;

/**
 * Parse a standard ASCII `.bvh` file into hierarchy joints + frame arrays.
 * @param {string} bvhText
 */
export function parseBvh(bvhText) {
  const lines = String(bvhText || "")
    .split(/\r?\n/)
    .map((l) => l.trim())
    .filter(Boolean);

  const joints = [];
  const stack = [];
  let channelCursor = 0;
  let inMotion = false;
  let frameCount = 0;
  let frameTime = 1 / 24;
  const frames = [];

  for (const line of lines) {
    if (line === "MOTION") {
      inMotion = true;
      continue;
    }
    if (!inMotion) {
      if (line.startsWith("ROOT ") || line.startsWith("JOINT ")) {
        const name = line.split(/\s+/)[1];
        const node = { name, parent: stack.at(-1)?.name || null, channels: [], channelOffset: channelCursor };
        joints.push(node);
        stack.push(node);
      } else if (line.startsWith("End Site")) {
        stack.push({ name: "__end__", endSite: true });
      } else if (line.startsWith("CHANNELS ")) {
        const parts = line.split(/\s+/);
        const count = Number(parts[1] || 0);
        const chans = parts.slice(2, 2 + count);
        const cur = stack.at(-1);
        if (cur && !cur.endSite) {
          cur.channels = chans;
          cur.channelOffset = channelCursor;
        }
        channelCursor += count;
      } else if (line === "}") {
        stack.pop();
      }
    } else {
      if (line.startsWith("Frames:")) {
        frameCount = Number(line.split(":")[1].trim());
      } else if (line.startsWith("Frame Time:")) {
        frameTime = Number(line.split(":")[1].trim()) || 1 / 24;
      } else {
        const vals = line.split(/\s+/).map(Number).filter((n) => Number.isFinite(n));
        if (vals.length >= channelCursor && channelCursor > 0) {
          frames.push(vals);
        }
      }
    }
  }

  return {
    joints,
    totalChannels: channelCursor,
    frameCount: frames.length || frameCount,
    frameTime,
    fps: Math.round(1 / Math.max(0.001, frameTime)),
    frames,
  };
}

function findJoint(joints, regex) {
  return joints.find((j) => regex.test(j.name));
}

function readChannel(frame, joint, channelRegex, fallback = 0) {
  if (!joint) return fallback;
  const idx = joint.channels.findIndex((c) => channelRegex.test(c));
  if (idx < 0) return fallback;
  const val = frame[joint.channelOffset + idx];
  return Number.isFinite(val) ? val : fallback;
}

/**
 * Compute exact Forward-Kinematics foot vertical reach (hip -> thigh 46 -> shin 42)
 * so we can lock the lowest planted foot strictly onto `groundY = 0` (ZERO floating!).
 */
export function computeGroundedBobY(lThighDeg, lKneeDeg, rThighDeg, rKneeDeg) {
  const THIGH = 46;
  const SHIN = 42;
  const REST_LEN = THIGH + SHIN; // 88px upright leg length
  const reachY = (th, kn) =>
    THIGH * Math.cos(th * DEG) + SHIN * Math.cos((th + kn) * DEG);
  const maxReach = Math.max(reachY(lThighDeg, lKneeDeg), reachY(rThighDeg, rKneeDeg));
  // Positive bobY shifts body down to keep lowest foot planted on groundY = 0
  return Math.round((REST_LEN - maxReach) * 100) / 100;
}

/**
 * Retarget a parsed (or raw text) `.bvh` motion capture file into a 2D `@cinevec/engine` Motion Clip.
 * Automatically applies biomechanical joint clamping & Foot-Contact Grounding.
 */
export function retargetBvhTo2DClip(bvhInput, opts = {}) {
  const parsed = typeof bvhInput === "string" ? parseBvh(bvhInput) : bvhInput;
  const { joints, frames, frameTime } = parsed;
  if (!frames || frames.length === 0) {
    throw new Error("BVH contains zero motion frames.");
  }

  const jSpine = findJoint(joints, /spine1|spine|chest/i) || findJoint(joints, /hips/i);
  const jHead = findJoint(joints, /head|neck/i);
  const jLThigh = findJoint(joints, /leftupleg|leftthigh|lthigh|l_thigh/i);
  const jLShin = findJoint(joints, /leftleg|leftshin|lshin|l_shin/i);
  const jRThigh = findJoint(joints, /rightupleg|rightthigh|rthigh|r_thigh/i);
  const jRShin = findJoint(joints, /rightleg|rightshin|rshin|r_shin/i);
  const jLArm = findJoint(joints, /leftarm|lupperarm|l_arm/i);
  const jLFore = findJoint(joints, /leftforearm|lforearm|l_forearm/i);
  const jRArm = findJoint(joints, /rightarm|rupperarm|r_arm/i);
  const jRFore = findJoint(joints, /rightforearm|rforearm|r_forearm/i);

  const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v));
  const keyframes = frames.map((fr, idx) => {
    const t = Math.round(idx * frameTime * 1000) / 1000;
    const torsoLean = clamp(readChannel(fr, jSpine, /Xrotation/i, 0), -18, 30);
    const headDeg = clamp(readChannel(fr, jHead, /Xrotation/i, 0), -20, 22);
    const lThighDeg = clamp(readChannel(fr, jLThigh, /Xrotation/i, 0), -42, 42);
    const lKneeDeg = clamp(Math.abs(readChannel(fr, jLShin, /Xrotation/i, 0)), 0, 68);
    const rThighDeg = clamp(readChannel(fr, jRThigh, /Xrotation/i, 0), -42, 42);
    const rKneeDeg = clamp(Math.abs(readChannel(fr, jRShin, /Xrotation/i, 0)), 0, 68);
    const lArmDeg = clamp(readChannel(fr, jLArm, /Xrotation|Zrotation/i, 6), -85, 85);
    const lForearmDeg = clamp(-Math.abs(readChannel(fr, jLFore, /Xrotation|Zrotation/i, 12)), -115, 0);
    const rArmDeg = clamp(readChannel(fr, jRArm, /Xrotation|Zrotation/i, -6), -85, 85);
    const rForearmDeg = clamp(-Math.abs(readChannel(fr, jRFore, /Xrotation|Zrotation/i, 12)), -115, 0);
    const bobY = computeGroundedBobY(lThighDeg, lKneeDeg, rThighDeg, rKneeDeg);
    return {
      t,
      bobY,
      torsoLean: Math.round(torsoLean * 10) / 10,
      headDeg: Math.round(headDeg * 10) / 10,
      lThighDeg: Math.round(lThighDeg * 10) / 10,
      lKneeDeg: Math.round(lKneeDeg * 10) / 10,
      rThighDeg: Math.round(rThighDeg * 10) / 10,
      rKneeDeg: Math.round(rKneeDeg * 10) / 10,
      lArmDeg: Math.round(lArmDeg * 10) / 10,
      lForearmDeg: Math.round(lForearmDeg * 10) / 10,
      rArmDeg: Math.round(rArmDeg * 10) / 10,
      rForearmDeg: Math.round(rForearmDeg * 10) / 10,
    };
  });

  const duration = Math.round(Math.max(frameTime, (frames.length - 1) * frameTime) * 1000) / 1000;
  return {
    schema: "cinevec.motion-clip/v1",
    name: opts.name || "imported_mocap",
    source: "bvh",
    loop: opts.loop !== undefined ? Boolean(opts.loop) : true,
    fps: parsed.fps,
    duration,
    footLocked: true,
    keyframes,
  };
}
