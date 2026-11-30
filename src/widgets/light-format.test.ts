import { describe, it, expect } from "vitest";
import { litLabel } from "./light-format";

describe("litLabel (Story 13.4, D4)", () => {
  it.each([
    [0, "Tout est éteint"],
    [1, "1 allumée"],
    [2, "2 allumées"],
    [7, "7 allumées"],
  ])("%i → « %s »", (n, label) => expect(litLabel(n)).toBe(label));
});
