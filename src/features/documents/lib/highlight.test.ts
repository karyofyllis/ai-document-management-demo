import { describe, expect, it } from "vitest"
import { highlight } from "@/features/documents/lib/highlight"

describe("highlight", () => {
  it("marks every match, keeping the original case", () => {
    expect(highlight("Report report.pdf", "rep")).toEqual([
      { text: "Rep", isMatch: true },
      { text: "ort ", isMatch: false },
      { text: "rep", isMatch: true },
      { text: "ort.pdf", isMatch: false },
    ])
  })

  it("returns the text as is for an empty query or no match", () => {
    expect(highlight("Invoice", "")).toEqual([
      { text: "Invoice", isMatch: false },
    ])
    expect(highlight("Invoice", "zzz")).toEqual([
      { text: "Invoice", isMatch: false },
    ])
  })
})
