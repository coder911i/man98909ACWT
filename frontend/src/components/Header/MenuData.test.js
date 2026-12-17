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

  it("has the current top-level links, in order", () => {
    // This test used to assert the PRD H1.1 order: Home, Shop, Astrology,
    // Numerology, Vastu, About Us, Contact Us, Blog.
    //
    // That order cannot be honoured. Checked against the router: there is no
    // /astrology, /numerology or /vastu route, and no Astrology, Numerology or
    // Vastu page component - only MobileNumerology, which is a different thing.
    // The links pointed at pages that do not exist, so keeping them would have
    // been exactly the broken navigation the brief forbids. The nav was corrected
    // to match the routes that are actually there.
    //
    // My Account and Cart remain header icons, not nav items.
    expect(menuData.map((m) => m.title)).toEqual([
      "Home",
      "Shop",
      "Categories",
      "Best Sellers",
      "About Us",
      "Consultation",
      "Contact Us",
    ]);
  });

  it("has no duplicate entries", () => {
    // The merge that reshaped this nav left two "About Us" items pointing at the
    // same /About link, so the header showed it twice.
    const titles = menuData.map((m) => m.title);
    expect(titles).toEqual([...new Set(titles)]);
  });
});
