import fs from "fs";
import path from "path";

/**
 * Every 3D scene must actually draw a frame.
 *
 * WHY THIS EXISTS
 * ---------------
 * The live hero was blank: a black rectangle where the solar system should be.
 * The cause was not a failed load or a broken camera - solarSystemHeroScene.js
 * built the whole system (sun, planets, orbits, stars, nebula), lit it, animated
 * it every frame, and never called renderer.render(). A transparent canvas over a
 * dark page is indistinguishable from "nothing rendered".
 *
 * It is invisible to every other kind of test: the module imports cleanly,
 * createScene returns a valid API, start() schedules a loop, no error is thrown,
 * and the loop runs. Only the pixels are missing.
 *
 * This checks the invariant directly, on the source, for every scene module.
 */

const SCENE_DIR = path.resolve(__dirname);

const sceneFiles = fs
  .readdirSync(SCENE_DIR)
  // useThreeScene.js is the hook that drives a scene, not a scene itself.
  .filter((f) => f.endsWith("Scene.js") && !f.startsWith("use") && !f.includes(".test."));

describe("3D scenes draw a frame", () => {
  it("finds the scene modules", () => {
    expect(sceneFiles.length).toBeGreaterThan(0);
  });

  it.each(sceneFiles)("%s calls renderer.render", (file) => {
    const source = fs.readFileSync(path.join(SCENE_DIR, file), "utf8");
    // Either the plain renderer or a post-processing composer may draw the frame.
    const draws = /\.render\s*\(/.test(source);
    expect({ file, draws }).toEqual({ file, draws: true });
  });

  it("keeps the render call inside the frame function, not a hover handler", () => {
    // The first attempt at this fix put renderer.render inside updateHover, which
    // early-returns unless something is hovered - so it still drew nothing. The
    // render must sit in renderFrame.
    const source = fs.readFileSync(
      path.join(SCENE_DIR, "solarSystemHeroScene.js"),
      "utf8"
    );
    const renderFrameAt = source.indexOf("const renderFrame");
    const updateHoverAt = source.indexOf("const updateHover");
    const renderAt = source.indexOf("renderer.render");

    expect(renderFrameAt).toBeGreaterThan(-1);
    expect(renderAt).toBeGreaterThan(renderFrameAt);
    // renderFrame is defined before updateHover, so a render call between them is
    // inside renderFrame.
    expect(renderAt).toBeLessThan(updateHoverAt);
  });
});
