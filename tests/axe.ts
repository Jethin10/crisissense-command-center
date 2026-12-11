import axe from "axe-core";

/**
 * Runs axe-core (WCAG 2.1 A/AA rules) against a rendered container.
 * `color-contrast` needs real layout, which jsdom lacks; contrast is enforced by the design tokens
 * documented in globals.css instead.
 */
export async function axeViolations(container: Element): Promise<axe.Result[]> {
  const results = await axe.run(container, {
    runOnly: { type: "tag", values: ["wcag2a", "wcag2aa", "wcag21a", "wcag21aa", "best-practice"] },
    rules: { "color-contrast": { enabled: false }, region: { enabled: false } },
  });
  return results.violations;
}
