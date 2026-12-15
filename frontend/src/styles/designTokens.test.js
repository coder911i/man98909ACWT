const fs = require("fs");
const path = require("path");

// These tests read the stylesheets directly. A CSS import in Jest is stubbed,
// so the file itself is the only way to assert what the token layer contains.
const read = (...parts) => fs.readFileSync(path.join(__dirname, ...parts), "utf8");

const indexCss = read("..", "index.css");

describe("design tokens", () => {
  it("defines every token group the design system promises", () => {
    const required = [
      // brand palette (pre-existing)
      "--c-navy",
      "--c-aqua",
      "--c-gold",
      "--c-ivory",
      "--c-ink",
      "--c-muted",
      // semantic states
      "--c-success",
      "--c-warning",
      "--c-danger",
      "--c-success-tint",
      "--c-danger-tint",
      // surfaces
      "--surface-page",
      "--surface-raised",
      "--surface-inverse",
      // typography
      "--font-sans",
      "--font-display",
      "--text-xs",
      "--text-base",
      "--text-3xl",
      "--weight-semibold",
      "--leading-normal",
      // spacing
      "--space-1",
      "--space-4",
      "--space-16",
      // radius, borders, shadows
      "--radius-sm",
      "--radius-md",
      "--radius-lg",
      "--radius-pill",
      "--border-subtle",
      "--shadow-md",
      // focus and motion
      "--focus-ring",
      "--ease-out",
      "--dur-base",
      // layering
      "--z-sticky",
      "--z-overlay",
    ];

    const missing = required.filter((token) => !new RegExp(`${token}\\s*:`).test(indexCss));
    expect(missing).toEqual([]);
  });

  it("keeps the radius scale aligned with what the components already used", () => {
    // Changing these values silently changes every corner on the site.
    expect(indexCss).toMatch(/--radius-md:\s*8px;/);
    expect(indexCss).toMatch(/--radius-lg:\s*12px;/);
    expect(indexCss).toMatch(/--radius-pill:\s*999px;/);
  });

  it("uses a 4px spacing base", () => {
    expect(indexCss).toMatch(/--space-1:\s*4px;/);
    expect(indexCss).toMatch(/--space-4:\s*16px;/);
    expect(indexCss).toMatch(/--space-8:\s*32px;/);
  });

  it("provides a visible focus treatment", () => {
    expect(indexCss).toMatch(/--focus-ring:\s*2px solid/);
    expect(indexCss).toMatch(/:focus-visible/);
  });
});

describe("component stylesheets use tokens", () => {
  // These were migrated to tokens in T-403. A raw hex here means someone
  // bypassed the design system, which is exactly what this guards against.
  const migrated = [
    ["..", "components", "Hero3D", "Hero3D.css"],
    ["..", "components", "Featured3D", "Featured3D.css"],
    ["..", "components", "ProductSpecs", "ProductSpecs.css"],
    ["..", "components", "ProductStock", "StockBadge.css"],
    ["..", "components", "GoogleSignIn", "GoogleSignIn.css"],
    ["..", "styles", "wishlist.css"],
    ["..", "components", "Cart", "CartDrawer.css"],
    ["..", "pages", "ShopCategoryPage", "ShopCategoryPage.css"],
    ["..", "pages", "Checkout", "Checkout.css"],
    ["..", "pages", "ProductDetailsVideo.css"],
  ];

  it.each(migrated)("%s contains no hard-coded colour", (...parts) => {
    const css = read(...parts);
    const hex = css.match(/#[0-9a-fA-F]{3,8}\b/g) || [];
    expect(hex).toEqual([]);
  });

  it("never applies a radius token to spacing properties", () => {
    // A blind search-and-replace can put --radius-* on padding/gap, which is
    // visually similar today and wrong the moment the scale changes.
    migrated.forEach((parts) => {
      const css = read(...parts);
      expect(css).not.toMatch(/\b(gap|padding|margin)(?:-[a-z]+)?\s*:\s*var\(--radius-/);
    });
  });
});

describe("commerce interaction layer", () => {
  const css = read("..", "index.css");

  it("gives every commerce button the same motion treatment", () => {
    expect(css).toContain("COMMERCE INTERACTIONS");
    expect(css).toMatch(/:where\(\s*\.cart-checkout-btn/);
    expect(css).toMatch(/:where\(\.cart-checkout-btn, \.checkout-place-order-btn\):hover/);
  });

  it("never disables motion for someone who asked to keep it", () => {
    // The reduced-motion block must exist for these buttons too, or the lift
    // would still animate for a visitor who turned motion off.
    const reduced = css.slice(css.indexOf("COMMERCE INTERACTIONS"));
    expect(reduced).toMatch(/prefers-reduced-motion: reduce/);
  });

  it("does not style a class that no component renders", () => {
    // A selector for a class nothing uses is dead CSS pretending to be coverage.
    expect(css).not.toContain(".subcategory-btn");
  });
});
