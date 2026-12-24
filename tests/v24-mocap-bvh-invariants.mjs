import assert from "node:assert/strict";
import { parseBvh, retargetBvhTo2DClip, computeGroundedBobY } from "../src/bvh-motion-retarget.mjs";
import { MOTION_CLIPS, registerMotionClip, sampleMotionClip, evaluateFlatVectorPose } from "../src/motion-clip-library.mjs";

console.log("=== Running v24 BVH Mocap Importer & Foot-Locked MotionClipPlayer Invariants ===");

// 1. Standard BVH parsing + 2D retargeting + Foot-Contact Grounding
const sampleBvh = `HIERARCHY
ROOT Hips
{
  OFFSET 0.0 90.0 0.0
  CHANNELS 6 Xposition Yposition Zposition Zrotation Xrotation Yrotation
  JOINT Spine
  {
    OFFSET 0.0 15.0 0.0
    CHANNELS 3 Zrotation Xrotation Yrotation
    JOINT Head
    {
      OFFSET 0.0 20.0 0.0
      CHANNELS 3 Zrotation Xrotation Yrotation
      End Site { OFFSET 0.0 10.0 0.0 }
    }
    JOINT LeftArm
    {
      OFFSET 12.0 12.0 0.0
      CHANNELS 3 Zrotation Xrotation Yrotation
      JOINT LeftForeArm
      {
        OFFSET 22.0 0.0 0.0
        CHANNELS 3 Zrotation Xrotation Yrotation
        End Site { OFFSET 20.0 0.0 0.0 }
      }
    }
  }
  JOINT LeftUpLeg
  {
    OFFSET 8.0 0.0 0.0
    CHANNELS 3 Zrotation Xrotation Yrotation
    JOINT LeftLeg
    {
      OFFSET 0.0 -42.0 0.0
      CHANNELS 3 Zrotation Xrotation Yrotation
      End Site { OFFSET 0.0 -40.0 0.0 }
    }
  }
  JOINT RightUpLeg
  {
    OFFSET -8.0 0.0 0.0
    CHANNELS 3 Zrotation Xrotation Yrotation
    JOINT RightLeg
    {
      OFFSET 0.0 -42.0 0.0
      CHANNELS 3 Zrotation Xrotation Yrotation
      End Site { OFFSET 0.0 -40.0 0.0 }
    }
  }
}
MOTION
Frames: 3
Frame Time: 0.0416667
0 90 0 0 0 0  0 2 0  0 0 0  0 10 0  0 15 0  0 -12 0  0 24 0  0 8 0  0 10 0
0 90 0 0 0 0  0 14 0  0 8 0  0 16 0  0 20 0  0 0 0  0 4 0  0 0 0  0 4 0
0 90 0 0 0 0  0 18 0  0 10 0  0 18 0  0 22 0  0 0 0  0 4 0  0 0 0  0 4 0
`;

const parsed = parseBvh(sampleBvh);
assert.equal(parsed.frames.length, 3);
assert.equal(parsed.fps, 24);
const clip = retargetBvhTo2DClip(parsed, { name: "royal_bow_bvh", loop: false });
assert.equal(clip.footLocked, true);
assert.equal(clip.keyframes.length, 3);
assert.ok(clip.keyframes.every((k) => k.lKneeDeg >= 0 && k.rKneeDeg >= 0 && k.lForearmDeg <= 0), "Anatomical locks must hold on imported BVH");
assert.equal(computeGroundedBobY(0, 0, 0, 0), 0, "Upright legs must have exactly 0.0 bobY");

// Register imported BVH clip into live player
registerMotionClip("royal_bow_bvh", clip);
assert.ok("royal_bow_bvh" in MOTION_CLIPS);
const sampled = sampleMotionClip("royal_bow_bvh", 0.08);
assert.ok(sampled.torsoLean > 10, "Imported BVH bow clip must lean torso forward");

// 2. Zero vertical floating on ALL standing/acting clips (idle, talk, command, bow, shock, wave)
for (const action of ["idle", "talk", "command", "bow", "shock", "wave"]) {
  for (let i = 0; i <= 40; i++) {
    const t = i * 0.15;
    const pose = evaluateFlatVectorPose("three_quarter", action, t, 0.5);
    assert.equal(pose.bobY, 0, `Standing/acting clip '${action}' must keep feet 100% grounded (bobY=0) at t=${t}, got ${pose.bobY}`);
  }
}

// 3. One-shot bow bends smoothly once and HOLDS (never bounces up & down like squats!)
const bowStart = evaluateFlatVectorPose("side", "bow", 0.0, 0);
const bowMid = evaluateFlatVectorPose("side", "bow", 0.8, 0);
const bowHold = evaluateFlatVectorPose("side", "bow", 3.5, 0);
assert.ok(bowMid.torsoLean > bowStart.torsoLean + 8, "Bow must lean forward from upright start");
assert.ok(Math.abs(bowHold.torsoLean - bowMid.torsoLean) < 2.5, "Bow must hold steadily instead of oscillating up and down");

console.log(`[PASS] v24 BVH Mocap Importer & Foot-Locked MotionClipPlayer verified (0 floating feet across 6 standing clips, one-shot bow hold).`);
