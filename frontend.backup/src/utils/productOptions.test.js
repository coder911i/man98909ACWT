import {
  activeGroupIds,
  cleanSelection,
  defaultSelection,
  describeSelection,
  isTreeGroup,
  isUnderPath,
  missingRequired,
  normalizeGroups,
  optionsLabel,
  optionsPrice,
  pathOfChoice,
  selectedChoiceIds,
  stepOptions,
  stepTitles,
} from "./productOptions";
import { gemstoneGroups, idOf, STYLE } from "./productOptions.fixtures";

const groups = normalizeGroups(gemstoneGroups());
const id = (label) => idOf(groups, label);
const sel = (...labels) => {
  // build { groupId: [ids] } from labels
  const out = {};
  labels.forEach((label) => {
    const group = groups.find((g) => g.choices.some((c) => c.label === label));
    out[group.id] = [...(out[group.id] || []), id(label)];
  });
  return out;
};

describe("normalizeGroups", () => {
  it("orders groups and choices for display and turns prices into numbers", () => {
    expect(groups.map((g) => g.name)).toEqual([STYLE, "Ring size", "Lab certificate"]);
    expect(groups[0].choices[0]).toMatchObject({ label: "Loose", priceDelta: 0 });
    expect(groups[0].choices[3].priceDelta).toBe(8000);
  });

  it("keeps creation order when the admin left every displayOrder at 0, and survives junk", () => {
    const g = (gid, created) => ({ id: gid, name: gid, displayOrder: 0, createdAt: created, choices: [{ id: `${gid}-c`, label: "x", priceDelta: "1.5" }] });
    expect(normalizeGroups([g("b", "2026-02-01"), g("a", "2026-01-01")]).map((x) => x.id)).toEqual(["a", "b"]);
    expect(normalizeGroups(undefined)).toEqual([]);
    expect(normalizeGroups([{ id: "empty", name: "No choices", choices: [] }])).toEqual([]);
  });
});

describe("isUnderPath", () => {
  it("matches the path and deeper steps only", () => {
    expect(isUnderPath("Ring › Silver › RD1", "Ring")).toBe(true);
    expect(isUnderPath("ring", " RING ")).toBe(true);
    expect(isUnderPath("Ringlet", "Ring")).toBe(false);
    expect(isUnderPath("Loose", "Ring")).toBe(false);
    expect(isUnderPath("Loose", "")).toBe(true);
  });
});

describe("which groups apply", () => {
  it("ring size is only asked for after a ring is chosen", () => {
    expect([...activeGroupIds(groups, {})].sort()).toEqual(["g-cert", "g-style"]);
    expect([...activeGroupIds(groups, sel("Loose"))].sort()).toEqual(["g-cert", "g-style"]);
    expect([...activeGroupIds(groups, sel("Pendant › Silver › PD1"))].sort()).toEqual(["g-cert", "g-style"]);
    expect([...activeGroupIds(groups, sel("Ring › Silver › RD1"))].sort()).toEqual(["g-cert", "g-size", "g-style"]);
  });

  it("changing from a ring to a pendant drops the ring size that no longer applies", () => {
    const ring = { ...sel("Ring › Silver › RD1"), "g-size": [id("6")] };
    expect(cleanSelection(groups, ring)["g-size"]).toEqual([id("6")]);
    const pendant = { ...ring, "g-style": [id("Pendant › Silver › PD1")] };
    expect(cleanSelection(groups, pendant)).toEqual({ "g-style": [id("Pendant › Silver › PD1")] });
  });

  it("drops unknown ids and keeps one choice in a single-choice group", () => {
    const messy = { "g-style": [id("Loose"), id("Ring › Silver › RD1")], "g-cert": ["nope", id("General certificate")] };
    expect(cleanSelection(groups, messy)).toEqual({ "g-style": [id("Loose")], "g-cert": [id("General certificate")] });
  });
});

describe("price, ids and validation", () => {
  const full = { ...sel("Ring › Silver › RD1", "General certificate", "X-ray certificate"), "g-size": [id("6")] };

  it("adds the chosen options to the price of one piece", () => {
    expect(optionsPrice(groups, {})).toBe(0);
    expect(optionsPrice(groups, sel("Loose"))).toBe(0);
    expect(optionsPrice(groups, sel("Pendant › Copper › PD1"))).toBe(1200);
    expect(optionsPrice(groups, full)).toBe(8000 + 200 + 500);
  });

  it("does not charge for a choice whose group no longer applies", () => {
    const stale = { ...sel("Loose"), "g-size": [id("6")] };
    expect(optionsPrice(groups, stale)).toBe(0);
    expect(selectedChoiceIds(groups, stale)).toEqual([id("Loose")]);
  });

  it("lists the ids to send with the order, in display order, applicable groups only", () => {
    expect(selectedChoiceIds(groups, full)).toEqual([id("Ring › Silver › RD1"), id("6"), id("General certificate"), id("X-ray certificate")]);
  });

  it("names what is still missing, only for groups that apply", () => {
    expect(missingRequired(groups, {})).toEqual([STYLE]);
    expect(missingRequired(groups, sel("Loose"))).toEqual([]);
    expect(missingRequired(groups, sel("Ring › Silver › RD1"))).toEqual(["Ring size"]);
    expect(missingRequired(groups, full)).toEqual([]);
  });

  it("describes the selection for the price summary and the order", () => {
    expect(describeSelection(groups, full).map((l) => [l.groupName, l.label, l.priceDelta])).toEqual([
      [STYLE, "Ring › Silver › RD1", 8000],
      ["Ring size", "6", 0],
      ["Lab certificate", "General certificate", 200],
      ["Lab certificate", "X-ray certificate", 500],
    ]);
    expect(optionsLabel(groups, full)).toBe("Ring › Silver › RD1 • Ring size: 6 • Lab certificate: General certificate, X-ray certificate");
    expect(optionsLabel(groups, {})).toBe("");
  });
});

describe("defaultSelection", () => {
  it("opens a required step-by-step group on its free first choice (Loose), but never presets a ring size", () => {
    const start = defaultSelection(groups);
    expect(start).toEqual({ "g-style": [id("Loose")] });
    expect(missingRequired(groups, start)).toEqual([]);
  });

  it("presets nothing when the first choice is not a free single-step one", () => {
    const paid = normalizeGroups([{ id: "g", name: "A › B", selectionType: "single", isRequired: true, choices: [{ id: "x", label: "Ring › Gold", priceDelta: "10" }] }]);
    expect(defaultSelection(paid)).toEqual({});
  });
});

describe("step-by-step groups", () => {
  const style = groups[0];

  it("recognises path groups and reads the step titles from the group name", () => {
    expect(isTreeGroup(style)).toBe(true);
    expect(isTreeGroup(groups[2])).toBe(false);
    expect(stepTitles(style)).toEqual(["Style", "Metal", "Design"]);
  });

  it("step 1: Loose is a real choice, Ring and Pendant lead on; each shows a picture", () => {
    const first = stepOptions(style, []);
    expect(first.map((o) => [o.segment, Boolean(o.leaf)])).toEqual([["Loose", true], ["Ring", false], ["Pendant", false]]);
    expect(first.map((o) => o.image)).toEqual(["https://img.example/loose.webp", "https://img.example/ring.webp", "https://img.example/pendant.webp"]);
  });

  it("step 2 and 3 narrow down to what exists under the chosen steps, and the last step holds the real choices", () => {
    expect(stepOptions(style, ["Ring"]).map((o) => o.segment)).toEqual(["Copper", "Silver"]);
    expect(stepOptions(style, ["Pendant"]).map((o) => o.segment)).toEqual(["Copper", "Silver"]);
    const designs = stepOptions(style, ["Ring", "Silver"]);
    expect(designs.map((o) => [o.segment, o.leaf.priceDelta])).toEqual([["RD1", 8000], ["RD2", 7500]]);
    expect(designs[0].leaf.id).toBe(id("Ring › Silver › RD1"));
    expect(stepOptions(style, ["Pendant", "Silver"]).map((o) => o.segment)).toEqual(["PD1"]);
  });

  it("finds nothing under a path that does not exist, and recovers the steps of a chosen choice", () => {
    expect(stepOptions(style, ["Bracelet"])).toEqual([]);
    expect(pathOfChoice(style, id("Ring › Silver › RD2"))).toEqual(["Ring", "Silver", "RD2"]);
    expect(pathOfChoice(style, "nope")).toEqual([]);
  });
});
