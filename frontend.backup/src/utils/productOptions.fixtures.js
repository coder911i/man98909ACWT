// A small gemstone-style configuration shaped like the standard options the backend seeds.
// (2 styles x 2 metals x 2 designs, a ring-size group that only applies to rings, optional certificates.)
const img = (name) => `https://img.example/${name}.webp`;

let n = 0;
const choice = (label, priceDelta, imageUrl, displayOrder) => ({ id: `c${(n += 1)}`, label, priceDelta: String(priceDelta), imageUrl: imageUrl || null, displayOrder });

const styleChoices = [
  choice("Loose", 0, img("loose"), 0),
  choice("Ring › Copper › RD1", 3000, img("ring"), 1),
  choice("Ring › Copper › RD2", 2500, img("ring"), 2),
  choice("Ring › Silver › RD1", 8000, img("ring"), 3),
  choice("Ring › Silver › RD2", 7500, img("ring"), 4),
  choice("Pendant › Copper › PD1", 1200, img("pendant"), 5),
  choice("Pendant › Silver › PD1", 2200, img("pendant"), 6),
];

export const STYLE = "Style › Metal › Design";

export const gemstoneGroups = () => [
  { id: "g-cert", name: "Lab certificate", selectionType: "multiple", isRequired: false, displayOrder: 2, choices: [choice("General certificate", 200, null, 0), choice("X-ray certificate", 500, null, 1)] },
  { id: "g-style", name: STYLE, selectionType: "single", isRequired: true, displayOrder: 0, choices: styleChoices },
  {
    id: "g-size",
    name: "Ring size",
    selectionType: "single",
    isRequired: true,
    displayOrder: 1,
    showWhenGroup: STYLE,
    showWhenPath: "Ring",
    choices: ["4", "5", "6", "7", "8"].map((s, i) => choice(s, 0, null, i)),
  },
];

export const idOf = (groups, label) => groups.flatMap((g) => g.choices).find((c) => c.label === label).id;
