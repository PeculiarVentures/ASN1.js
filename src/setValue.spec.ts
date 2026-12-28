import { describe, expect, it } from "vitest";
import * as asn1js from "./index";

const hex = (block: asn1js.BaseBlock): string => block.toString("hex");

const stringTypes = [
  asn1js.Utf8String,
  asn1js.BmpString,
  asn1js.UniversalString,
  asn1js.NumericString,
  asn1js.PrintableString,
  asn1js.TeletexString,
  asn1js.VideotexString,
  asn1js.IA5String,
  asn1js.GraphicString,
  asn1js.VisibleString,
  asn1js.GeneralString,
  asn1js.CharacterString,
  asn1js.DATE,
  asn1js.TimeOfDay,
  asn1js.DateTime,
  asn1js.Duration,
  asn1js.TIME,
] as const;

const timeTypes = [
  { type: asn1js.UTCTime, before: "200101000000Z", after: "210203040506Z" },
  { type: asn1js.GeneralizedTime, before: "20200101000000Z", after: "20210203040506Z" },
] as const;

describe("setValue on string types", () => {
  it.each(stringTypes.map((type) => ({ name: type.NAME, type })))("$name encodes like a new object", ({ type }) => {
    // shorter, empty, and long enough to need a long-form length
    for (const value of ["1", "", "12345", "7".repeat(200)]) {
      const block = new type({ value: "123" });
      block.setValue(value);
      expect(block.getValue()).toBe(value);
      expect(hex(block)).toBe(hex(new type({ value })));

      const parsed = asn1js.fromBER(block.toBER());
      expect(parsed.offset).not.toBe(-1);
      expect(parsed.result).toBeInstanceOf(type);
      expect((parsed.result as asn1js.Utf8String).getValue()).toBe(value);
    }
  });

  it.each([
    { form: "definite", input: [0x2c, 0x03, 0x0c, 0x01, 0x41] },
    { form: "indefinite", input: [0x2c, 0x80, 0x0c, 0x01, 0x41, 0x00, 0x00] },
  ])("writes a primitive after parsing a constructed string of $form length", ({ input }) => {
    const { result } = asn1js.fromBER(new Uint8Array(input));
    const text = result as asn1js.Utf8String;
    expect(text).toBeInstanceOf(asn1js.Utf8String);
    expect(text.idBlock.isConstructed).toBe(true);
    text.setValue("hi");
    expect(hex(text)).toBe("0c026869");
  });

  it("leaves the object unchanged when the string cannot be encoded", () => {
    const text = asn1js.fromBER(new Uint8Array([0x2c, 0x03, 0x0c, 0x01, 0x41])).result as asn1js.Utf8String;
    expect(() => text.setValue("\ud800")).toThrow(TypeError);
    expect(hex(text)).toBe("2c030c0141");
  });

  it("updates a parsed SEQUENCE without touching the input buffer", () => {
    const input = new Uint8Array([0x30, 0x06, 0x0c, 0x01, 0x41, 0x02, 0x01, 0x05]);
    const original = input.slice();
    const sequence = asn1js.fromBER(input, { copyInput: false }).result as asn1js.Sequence;
    (sequence.valueBlock.value[0] as asn1js.Utf8String).setValue("hello");
    expect(hex(sequence)).toBe("300a0c0568656c6c6f020105");
    expect(input).toEqual(original);
  });
});

describe("setValue on time types", () => {
  it.each(timeTypes)("$type.NAME recovers from a failed fromBER", ({ type, before, after }) => {
    const time = new type({ value: before });
    time.lenBlock.length = 13;
    expect(time.fromBER(new Uint8Array(2), 0, 2)).toBe(-1);
    expect(time.error).not.toBe("");
    time.setValue(after);
    expect(time.error).toBe("");
    expect(time.getValue()).toBe(after);
    expect(hex(time)).toBe(hex(new type({ value: after })));
  });

  it.each(timeTypes)("$type.NAME writes a primitive after a constructed form", ({ type, before, after }) => {
    const time = new type({ value: before });
    time.idBlock.isConstructed = true;
    time.lenBlock.isIndefiniteForm = true;
    time.setValue(after);
    expect(hex(time)).toBe(hex(new type({ value: after })));
  });

  it.each(["", "XX210203040506Zjunk", "x210203040506Z", "210203040506Zx", "210203040506Z\n", "219999999999Z", "210230000000Z", "210203240000Z"])(
    "UTCTime rejects %j and keeps the earlier value, then recovers",
    (value) => {
      const time = new asn1js.UTCTime({ value: "200101000000Z" });
      const before = hex(time);
      time.setValue(value);
      expect(time.error).toBe("Wrong input string for conversion");
      expect(time.toDate().toISOString()).toBe("2020-01-01T00:00:00.000Z");
      expect(hex(time)).toBe(before);

      time.setValue("210203040506Z");
      expect(time.error).toBe("");
      expect(hex(time)).toBe(hex(new asn1js.UTCTime({ value: "210203040506Z" })));
    },
  );

  it.each([
    { value: "210203040506Z", utc: "2021-02-03T04:05:06.000Z" },
    { value: "2102030405Z", utc: "2021-02-03T04:05:00.000Z" },
    { value: "210203040506+0100", utc: "2021-02-03T03:05:06.000Z" },
    { value: "500101000000Z", utc: "1950-01-01T00:00:00.000Z" },
    { value: "491231235959Z", utc: "2049-12-31T23:59:59.000Z" },
    { value: "240229000000Z", utc: "2024-02-29T00:00:00.000Z" },
  ])("UTCTime accepts and preserves $value", ({ value, utc }) => {
    const time = new asn1js.UTCTime({ value: "200101000000Z" });
    time.setValue(value);
    expect(time.error).toBe("");
    expect(time.getValue()).toBe(value);
    expect(time.toDate().toISOString()).toBe(utc);
    expect(hex(time)).toBe(hex(new asn1js.UTCTime({ value })));
  });
});

describe("GeneralizedTime.setValue and impossible dates", () => {
  const before = "20200101102030.5Z";

  it.each([
    "20219999000000Z",
    "20210001000000Z",
    "20210100000000Z",
    "20210230000000Z",
    "21000229",
    "2021020324Z",
    "202102030460Z",
    "20210203040560Z",
    "20210229040506+0100",
    "20210203990000.5Z",
    "20210203040506+9999",
    "20210203040506+0160",
    "20210203040506.5e3Z",
    "20210203040506.5 ",
    "20210203Z",
    "20000229",
  ])("rejects %j and leaves the object unchanged", (value) => {
    const time = new asn1js.GeneralizedTime({ value: before });
    const unchanged = { bytes: hex(time), json: time.toJSON() };
    expect(() => time.setValue(value)).toThrow("Wrong input string for conversion");
    expect({ bytes: hex(time), json: time.toJSON() }).toEqual(unchanged);
  });

  it.each(["20240229000000Z", "2021020304Z", "202102030405.5Z", "20161231235960Z", "2021020304.9-0130", "20210203000000-0500", "20210203040506+01"])("accepts %j", (value) => {
    const time = new asn1js.GeneralizedTime({ value: before });
    time.setValue(value);
    expect(time.getValue()).toBe(value);
    expect(hex(time)).toBe(hex(new asn1js.GeneralizedTime({ value })));
  });

  it("is still tolerated by the constructor and fromBER", () => {
    const value = "20219999000000Z";
    const parsed = asn1js.fromBER(new asn1js.GeneralizedTime({ value }).toBER());
    expect(parsed.offset).not.toBe(-1);
    expect((parsed.result as asn1js.GeneralizedTime).month).toBe(99);
  });
});

describe("setValue length form", () => {
  it("uses a short length again after a long value", () => {
    const text = new asn1js.Utf8String({ value: "7".repeat(200) });
    text.toBER();
    text.setValue("hi");
    expect(hex(text)).toBe("0c026869");
  });
});
