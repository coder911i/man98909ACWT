import {
  contentFromForm,
  emptyBlock,
  emptyStep,
  formFromContent,
  fromLines,
  fromParagraphs,
  validateServiceForm,
} from "./serviceContentForm";

// Same shape as the Birth Chart Analysis page in the catalogue.
const astrology = {
  intro: ["First paragraph.", "Second paragraph."],
  provide: [
    { title: "Complete Analysis", description: "A structured analysis:", points: ["Ascendant", "Houses"] },
    { title: "Health", description: "Wellbeing factors.", points: ["Periods"], note: "Not medical advice." },
    { title: "Remedies", description: "Where relevant.", points: [] },
  ],
  provideNote: "You get a full report.",
  analysisSteps: [
    { title: "Share your details", description: "Date, time and place." },
    { title: "Analyse", description: "We read the chart." },
  ],
  receive: ["Personalised analysis", "One-to-one consultation"],
  concernOptions: ["Career", "Marriage"],
  closingHeading: "Your chart.",
  closingText: "Get it analysed.",
};

// The Mobile Number page: its own layout keys that the form knows nothing about.
const mobilePage = {
  sections: ["about", "process", "receive"],
  about: { heading: "Who are we", paragraphs: ["x"] },
  process: { heading: "How", steps: [{ title: "a", description: "b" }] },
  testimonials: { heading: "Stories", items: [] },
  receive: ["Analysis of your number"],
};

describe("service content <-> form", () => {
  it("round-trips a full page without losing or changing anything", () => {
    expect(contentFromForm(astrology, formFromContent(astrology))).toEqual(astrology);
  });

  it("keeps every key the form does not know about (custom layouts survive a form save)", () => {
    const out = contentFromForm(mobilePage, formFromContent(mobilePage));
    expect(out).toEqual(mobilePage);
    expect(out.sections).toEqual(["about", "process", "receive"]);
    expect(out.process.steps).toHaveLength(1);
  });

  it("treats missing or junk content as empty, and an empty form as an empty page", () => {
    [undefined, null, [], "text", 5].forEach((c) => {
      expect(contentFromForm({}, formFromContent(c))).toEqual({});
    });
  });

  it("applies edits: paragraphs, one-per-line lists, trimmed text", () => {
    const form = formFromContent({});
    form.intro = "One.\n\n  Two.  \n\n\nThree.";
    form.receive = " A \n\nB\n";
    form.concernOptions = "Career\nMarriage";
    form.closingText = "  Bye  ";
    form.provide = [{ ...emptyBlock(), title: " T ", description: "D", points: "p1\n\np2", note: "  " }];
    form.analysisSteps = [{ title: "S", description: "SD" }];
    expect(contentFromForm({}, form)).toEqual({
      intro: ["One.", "Two.", "Three."],
      receive: ["A", "B"],
      concernOptions: ["Career", "Marriage"],
      closingText: "Bye",
      provide: [{ title: "T", description: "D", points: ["p1", "p2"] }], // blank note dropped
      analysisSteps: [{ title: "S", description: "SD" }],
    });
  });

  it("removes a key when its field is cleared, instead of saving an empty value", () => {
    const form = formFromContent(astrology);
    form.provideNote = "";
    form.closingHeading = "   ";
    form.receive = "";
    form.provide = [];
    const out = contentFromForm(astrology, form);
    ['provideNote', 'closingHeading', 'receive', 'provide'].forEach((k) => expect(out).not.toHaveProperty(k));
    expect(out.intro).toEqual(astrology.intro);
  });

  it("drops fully blank blocks and steps that were added but never filled in", () => {
    const form = formFromContent(astrology);
    form.provide = [...form.provide, emptyBlock()];
    form.analysisSteps = [...form.analysisSteps, emptyStep()];
    const out = contentFromForm(astrology, form);
    expect(out.provide).toHaveLength(3);
    expect(out.analysisSteps).toHaveLength(2);
  });

  it("splits text the way the form promises", () => {
    expect(fromLines(" a \n\n b ")).toEqual(["a", "b"]);
    expect(fromParagraphs("a\nstill a\n\nb")).toEqual(["a\nstill a", "b"]);
    expect(fromLines(undefined)).toEqual([]);
  });
});

describe("validateServiceForm", () => {
  it("accepts a normal form and an untouched empty one", () => {
    expect(validateServiceForm(formFromContent(astrology))).toBeNull();
    expect(validateServiceForm(formFromContent({}))).toBeNull();
  });

  it("needs a title on every block and step that has anything in it", () => {
    const form = formFromContent({});
    form.provide = [{ ...emptyBlock(), description: "no title" }];
    expect(validateServiceForm(form)).toMatch(/block needs a title/);
    form.provide = [];
    form.analysisSteps = [{ title: "", description: "no title" }];
    expect(validateServiceForm(form)).toMatch(/analysis step needs a title/);
  });

  it("rejects duplicate titles, which the public page uses as list keys", () => {
    const form = formFromContent({});
    form.provide = [
      { ...emptyBlock(), title: "Same" },
      { ...emptyBlock(), title: " same " },
    ];
    expect(validateServiceForm(form)).toMatch(/same title/);
  });
});
