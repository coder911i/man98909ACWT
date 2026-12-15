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

  it("still has the public top-level links, in order", () => {
    expect(menuData.map((m) => m.title)).toEqual([
      "Home",
      "Our Philosophy",
      "The Shoppe",
      "Consultations Offered",
      "Blog",
      "Contact Us",
    ]);
  });
});
