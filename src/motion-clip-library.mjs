/**
 * @cinevec/engine — Grounded Motion Clip Library & Registry (v24.0)
 *
 * Re-exports the built-in Foot-Locked Keyframed Motion Clips (`MOTION_CLIPS`)
 * and runtime registry (`registerMotionClip`, `sampleMotionClip`) so both
 * standalone HTML5 bundles and Node/Remotion pipelines share ONE source of truth.
 */
export {
  MOTION_CLIPS,
  registerMotionClip,
  sampleMotionClip,
  evaluateFlatVectorPose,
} from "./flat-vector-runtime.mjs";
export { parseBvh, retargetBvhTo2DClip, computeGroundedBobY } from "./bvh-motion-retarget.mjs";
