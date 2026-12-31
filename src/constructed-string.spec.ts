import * as assert from "node:assert";
import { describe, it } from "vitest";
import * as asn1js from ".";

describe("constructed character strings", () => {
  const cases = {
    "definite length": "2c06040161040162",
    "nested segments": "2c082403040161040162",
  };

  for (const [name, encoded] of Object.entries(cases)) {
    it(`joins the segments: ${name}`, () => {
      const input = Buffer.from(encoded, "hex");
      const { result, offset } = asn1js.fromBER(input);

      assert.strictEqual(offset, input.length);
      assert.strictEqual((result as asn1js.Utf8String).getValue(), "ab");
      assert.strictEqual(Buffer.from(result.toBER()).toString("hex"), "0c026162");
    });
  }
});
