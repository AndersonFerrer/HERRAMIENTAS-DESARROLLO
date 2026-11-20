import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { resolveSectionId } from "../../web/src/app/section-selection.js";

describe("teacher active section", () => {
  const sections = [{ id: "1" }, { id: "2" }];
  it("selects only one owned section and retains a valid selection", () => {
    assert.equal(resolveSectionId("", sections), "1");
    assert.equal(resolveSectionId("2", sections), "2");
    assert.equal(resolveSectionId("3", sections), "1");
  });
  it("clears context when the teacher has no sections", () => {
    assert.equal(resolveSectionId("1", []), "");
  });
});
