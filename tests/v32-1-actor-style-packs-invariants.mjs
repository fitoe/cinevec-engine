import assert from "node:assert/strict";
import { ACTOR_STYLE_PACKS, resolveActorStylePack, renderHighCraftActorSvg } from "../src/flat-vector-runtime.mjs";

const styleIds = Object.keys(ACTOR_STYLE_PACKS);
assert.deepEqual(styleIds, ["classic", "storybook_cinema", "anime_cel", "gothic_woodcut", "paper_cutout"]);

const rendered = new Map();
for (const styleId of styleIds) {
  const pack = resolveActorStylePack(styleId);
  assert.equal(pack.id, styleId);
  const svg = renderHighCraftActorSvg({
    x: 640,
    y: 580,
    scale: 1,
    view: "three_quarter",
    facing: 1,
    action: "idle",
    t: 0.5,
    spec: {
      artStyle: styleId,
      headKind: "classic_bob",
      accessory: "bow",
      outfit: "bell_gown",
      colors: { top: "#183F8C", bottom: "#F2C64B", accent: "#C81024" },
    },
  });
  assert.ok(svg.length > 2500, `Style ${styleId} should render full actor SVG`);
  assert.ok(!svg.includes("NaN"), `Style ${styleId} must not contain NaN`);
  rendered.set(styleId, svg);
}

// Verify each style produces genuinely distinct geometry/signatures
assert.ok(rendered.get("anime_cel").includes("M -30,-34 L -16,-43"), "anime_cel should include angel-ring hair highlight");
assert.ok(rendered.get("gothic_woodcut").includes('stroke="#0D0812" stroke-width="2.45"'), "gothic_woodcut should include bold woodcut ink");
assert.ok(rendered.get("paper_cutout").includes('stroke-dasharray="6 4"'), "paper_cutout should include decorative dashed folk-art band");
assert.notEqual(rendered.get("anime_cel"), rendered.get("storybook_cinema"));
assert.notEqual(rendered.get("gothic_woodcut"), rendered.get("paper_cutout"));

console.log("[PASS] v32.1 5-pack character art-style renderer invariants (5/5)");
