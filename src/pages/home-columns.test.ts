import { describe, it, expect } from "vitest";
import { HOME_COLUMNS } from "./home-columns";

describe("HOME_COLUMNS", () => {
  // The home picks its grid template from this table by column count. A missing
  // or reworded entry would leave the grid with no template (Tailwind cannot
  // generate a class it never saw verbatim), so the columns would stack and the
  // kiosk overflow — silently. Pin both supported layouts to their literals.
  it("maps 2 columns to Ambiance 312px + the rest (centre column empty, D1)", () => {
    expect(HOME_COLUMNS[2]).toBe("grid-cols-[312px_minmax(0,1fr)]");
  });

  it("maps 3 columns to Ambiance 312px + centre + Maison 292px", () => {
    expect(HOME_COLUMNS[3]).toBe("grid-cols-[312px_minmax(0,1fr)_292px]");
  });

  it("supports no other count (a 4th domain column is a layout decision)", () => {
    expect(Object.keys(HOME_COLUMNS).sort()).toEqual(["2", "3"]);
  });
});
