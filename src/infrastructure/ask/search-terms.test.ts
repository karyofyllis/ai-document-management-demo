import { describe, expect, it } from "vitest"
import { toSearchTerms } from "@/infrastructure/ask/search-terms"

describe("toSearchTerms", () => {
  it("drops English and Greek filler words", () => {
    expect(toSearchTerms("What are the payment terms?")).toEqual([
      "payment",
      "terms",
    ])
    expect(toSearchTerms("Ποια είναι η προθεσμία πληρωμής;")).toEqual([
      "προθεσμία",
      "πληρωμής",
    ])
  })

  it("keeps numbers and removes duplicates", () => {
    expect(toSearchTerms("invoice 2024 invoice")).toEqual(["invoice", "2024"])
  })

  it("returns nothing for a question of filler words only", () => {
    expect(toSearchTerms("what is it?")).toEqual([])
  })
})
