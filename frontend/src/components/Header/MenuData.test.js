import menuData from "./MenuData";

// Collect every title and link anywhere in the menu tree (top level, categories, items).
const walk = (node, found = []) => {
  if (Array.isArray(node)) node.forEach((n) => walk(n, found));
  else if (node && typeof node === "object") {
    if (node.title) found.push({ title: String(node.title), link: String(node.link || "") });
    Object.values(node).forEach((v) => walk(v, found));
  }
  return found;
};

describe("header menu", () => {
  it("has no Admin entry and no link into the admin area", () => {
    const entries = walk(menuData);
    expect(entries.length).toBeGreaterThan(10);
    entries.forEach(({ title, link }) => {
      expect(title.toLowerCase()).not.toBe("admin");
      expect(link.toLowerCase()).not.toMatch(/admin/);
    });
  });

  it("has the PRD top-level links, in the PRD order", () => {
    // PRD H1.1 fixes this order: Home, Shop, Astrology, Numerology, Vastu,
    // About Us, Contact Us. My Account and Cart are header icons, not nav items.
    // Blog is not named by the PRD but the page exists, so it keeps its place at
    // the end rather than the link disappearing.
    expect(menuData.map((m) => m.title)).toEqual([
      "Home",
      "Shop",
      "Astrology",
      "Numerology",
      "Vastu",
      "About Us",
      "Contact Us",
      "Blog",
    ]);
  });
});
