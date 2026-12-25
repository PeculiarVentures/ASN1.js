import * as assert from "assert";
import * as asn1js from "./index";
import { describe, it } from "vitest";

describe("UTCTime", () => {
  it("encodes the boundary years of the two-digit range", () => {
    assert.strictEqual(new asn1js.UTCTime({ valueDate: new Date(Date.UTC(1950, 0, 1)) }).toString(), "500101000000Z");
    assert.strictEqual(new asn1js.UTCTime({ valueDate: new Date(Date.UTC(2049, 11, 31, 23, 59, 59)) }).toString(), "491231235959Z");
  });

  it("throws on years it cannot represent", () => {
    for (const year of [1850, 1949, 2050, 2150]) {
      assert.throws(() => new asn1js.UTCTime({ valueDate: new Date(Date.UTC(year, 0, 1)) }), /between 1950 and 2049/);
    }
    assert.throws(() => new asn1js.UTCTime({ valueDate: new Date(NaN) }), RangeError);
  });

  it("leaves GeneralizedTime years unrestricted", () => {
    const asn = new asn1js.GeneralizedTime({ valueDate: new Date(Date.UTC(2150, 0, 1)) });

    assert.strictEqual(asn.toDate().getUTCFullYear(), 2150);
  });

  it("stringifies without throwing when no date is set", () => {
    assert.strictEqual(new asn1js.UTCTime().toString(), "000000000000Z");

    const parsed = asn1js.fromBER(new Uint8Array([0x17, 0x01, 0x41]));
    assert.doesNotThrow(() => `${parsed.result}`);
  });

  it("setValue updates the date and the BER encoding", () => {
    for (const [type, before, after] of [
      [asn1js.UTCTime, "200101000000Z", "210203040506Z"],
      [asn1js.GeneralizedTime, "20200101000000Z", "20210203040506Z"],
    ] as const) {
      const asn = new type({ value: before });
      asn.setValue(after);

      assert.strictEqual(asn.getValue(), after);
      assert.strictEqual(asn.toDate().toISOString(), "2021-02-03T04:05:06.000Z");
      assert.strictEqual(asn.toString("hex"), new type({ value: after }).toString("hex"));
    }
  });

  it("setValue does not encode an invalid UTCTime string", () => {
    const t = new asn1js.UTCTime({ value: "200101000000Z" });
    t.setValue("garbage");

    assert.strictEqual(t.error, "Wrong input string for conversion");
    assert.notStrictEqual(t.getValue(), "garbage");
    assert.strictEqual(t.toDate().toISOString(), "2020-01-01T00:00:00.000Z");
    assert.strictEqual(t.toString("hex"), new asn1js.UTCTime({ value: "200101000000Z" }).toString("hex"));
  });

  it("GeneralizedTime.setValue clears leftover fields from the earlier value", () => {
    const g = new asn1js.GeneralizedTime({ value: "20200101000000.5Z" });
    g.setValue("20210203040506Z");
    assert.strictEqual(g.toDate().toISOString(), "2021-02-03T04:05:06.000Z");

    const g2 = new asn1js.GeneralizedTime({ value: "20200101102030Z" });
    g2.setValue("2021020300Z");
    assert.strictEqual(g2.toDate().toISOString(), "2021-02-03T00:00:00.000Z");
    assert.strictEqual(g2.minute, 0);
    assert.strictEqual(g2.second, 0);
    assert.strictEqual(g2.millisecond, 0);
  });

  it("GeneralizedTime.setValue rejects a date without a time of day", () => {
    const g = new asn1js.GeneralizedTime({ value: "20200101102030Z" });
    const before = g.toString("hex");

    assert.throws(() => g.setValue("20210203Z"), /Wrong input string for conversion/);
    assert.strictEqual(g.toDate().toISOString(), "2020-01-01T10:20:30.000Z");
    assert.strictEqual(g.toString("hex"), before);
  });

  it("UTCTime.setValue rejects lowercase z and keeps the earlier value", () => {
    const t = new asn1js.UTCTime({ value: "200101000000Z" });
    const before = t.toString("hex");
    t.setValue("210203040506z");

    assert.strictEqual(t.error, "Wrong input string for conversion");
    assert.strictEqual(t.toDate().toISOString(), "2020-01-01T00:00:00.000Z");
    assert.strictEqual(t.toString("hex"), before);
  });

  it("a failed GeneralizedTime.setValue leaves the earlier value intact", () => {
    const g = new asn1js.GeneralizedTime({ value: "20200101000000Z" });
    assert.throws(() => g.setValue("2021abcd01.5Z"), /Wrong input string for conversion/);
    assert.strictEqual(g.toDate().toISOString(), "2020-01-01T00:00:00.000Z");
    assert.strictEqual(g.toString("hex"), new asn1js.GeneralizedTime({ value: "20200101000000Z" }).toString("hex"));
  });
});
