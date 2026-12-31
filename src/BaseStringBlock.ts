import { BaseBlock, type BaseBlockParams } from "./BaseBlock";
import type { IStringConvertible } from "./types";
import { EMPTY_STRING } from "./internals/constants";
import type { LocalStringValueBlock, LocalStringValueBlockJson, LocalStringValueBlockParams } from "./internals/LocalStringValueBlock";
import type { FromBerContext } from "./parser";
import { checkPrimitiveEncoding } from "./der";
import { report } from "./internals/der";
import { LocalConstructedValueBlock } from "./internals/LocalConstructedValueBlock";

export interface BaseStringBlockParams extends BaseBlockParams, LocalStringValueBlockParams {}
export type BaseStringBlockJson = LocalStringValueBlockJson;

// eslint-disable-next-line @stylistic/max-len
export abstract class BaseStringBlock<T extends LocalStringValueBlock = LocalStringValueBlock, J extends BaseStringBlockJson = BaseStringBlockJson>
  extends BaseBlock<T, J>
  implements IStringConvertible
{
  public static override NAME = "BaseStringBlock";

  /**
   * String value
   * @since 3.0.0
   */
  public getValue(): string {
    return this.valueBlock.value;
  }

  /**
   * String value
   * @param value String value
   * @since 3.0.0
   */
  public setValue(value: string): void {
    this.valueBlock.value = value;
  }

  constructor({ value = EMPTY_STRING, ...parameters }: BaseStringBlockParams = {}, stringValueBlockType: new () => T) {
    super(parameters, stringValueBlockType);

    if (value) {
      this.fromString(value);
    }
  }

  public override fromBER(inputBuffer: ArrayBuffer | Uint8Array, inputOffset: number, inputLength: number, context?: FromBerContext): number {
    this.error = EMPTY_STRING;
    const length = this.lenBlock.isIndefiniteForm ? inputLength : this.lenBlock.length;
    // A constructed string is split into segments, which may be constructed themselves.
    // Indefinite length is left as it was.
    const segments = this.idBlock.isConstructed && !this.lenBlock.isIndefiniteForm ? new LocalConstructedValueBlock() : undefined;
    const valueBlock = segments ?? this.valueBlock;
    const resultOffset = valueBlock.fromBER(inputBuffer, inputOffset, length, context);
    if (resultOffset === -1) {
      this.error = valueBlock.error;

      return resultOffset;
    }

    if (segments) {
      // A constructed OCTET STRING segment holds its own segments, a string one is joined already
      const contents = (segment: any): Uint8Array[] => segment.idBlock.isConstructed
        ? segment.valueBlock.value.flatMap(contents)
        : [segment.valueBlock.valueHexView];
      const parts = segments.value.flatMap(contents);
      const joined = new Uint8Array(parts.reduce((sum, part) => sum + part.length, 0));
      parts.reduce((offset, part) => {
        joined.set(part, offset);

        return offset + part.length;
      }, 0);
      this.valueBlock.valueHexView = joined;
    }

    const valueError = this.checkValue(this.valueBlock.valueHexView, context);
    if (valueError) {
      this.error = valueError;

      return -1;
    }

    this.fromBuffer(this.valueBlock.valueHexView);
    if (context?.encodingRules === "DER" && this.error) {
      return -1;
    }

    if (!this.idBlock.error.length) this.blockLength += this.idBlock.blockLength;

    if (!this.lenBlock.error.length) this.blockLength += this.lenBlock.blockLength;

    if (!valueBlock.error.length) this.blockLength += valueBlock.blockLength;
    // The value is whole now, so it is written back in the primitive form
    if (segments) {
      this.idBlock.isConstructed = false;
    }

    return resultOffset;
  }

  /**
   * Validates the raw value bytes before they are decoded
   * @param view Value bytes read from BER
   * @param context Parser state, including the requested encoding rules
   * @returns Error message, or an empty string if the value is valid
   */
  protected checkValue(view: Uint8Array, context?: FromBerContext): string {
    if (context?.encodingRules === "DER") {
      const issue = checkPrimitiveEncoding(this.idBlock.tagNumber, this.idBlock.isConstructed, view);
      if (issue) return report(context, issue);
    }

    return EMPTY_STRING;
  }

  /**
   * Function converting ArrayBuffer into ASN.1 internal string
   * @param inputBuffer ASN.1 BER encoded array
   */
  public abstract fromBuffer(inputBuffer: ArrayBuffer | Uint8Array): void;

  public abstract fromString(inputString: string): void;

  protected override onAsciiEncoding(): string {
    return `${(this.constructor as typeof BaseStringBlock).NAME} : '${this.valueBlock.value}'`;
  }
}
