import { checkCalendarTime } from "./internals/calendar";
import { typeStore } from "./TypeStore";
import { type IUTCTime, type UTCTimeParams, type UTCTimeJson, UTCTime, type DateStringEncoding } from "./UTCTime";

export interface IGeneralizedTime extends IUTCTime {
  millisecond: number;
}

export type GeneralizedTimeParams = UTCTimeParams;

export interface GeneralizedTimeJson extends UTCTimeJson {
  millisecond: number;
}

export class GeneralizedTime extends UTCTime {
  static {
    typeStore.GeneralizedTime = this;
  }

  public static override NAME = "GeneralizedTime";

  public millisecond: number;

  constructor(parameters: GeneralizedTimeParams = {}) {
    super(parameters);

    this.millisecond ??= 0;

    this.idBlock.tagClass = 1; // UNIVERSAL
    this.idBlock.tagNumber = 24; // GeneralizedTime
  }

  protected override checkYear(): void {
    // GeneralizedTime has a four-digit year, so any year is representable
  }

  public override fromDate(inputDate: Date): void {
    super.fromDate(inputDate);
    this.millisecond = inputDate.getUTCMilliseconds();
  }

  public override toDate(): Date {
    const utcDate = Date.UTC(this.year, this.month - 1, this.day, this.hour, this.minute, this.second, this.millisecond);
    return new Date(utcDate);
  }

  /**
   * Fills the date fields from an ASN.1 time string
   * @param inputString Time string
   * @param strict Reject the impossible dates and malformed strings that parsing tolerates
   */
  public override fromString(inputString: string, strict = false): void {
    // Parse into locals and assign only on success so a failed setValue cannot leave a half-updated object,
    // and a shorter new value cannot keep leftover fields from the earlier value.
    let isUTC = false;

    let timeString = "";
    let dateTimeString = "";
    let fractionPart = 0;

    let parser: RegExp;

    let hourDifference = 0;
    let minuteDifference = 0;

    let year = 0;
    let month = 0;
    let day = 0;
    let hour = 0;
    let minute = 0;
    let second = 0;
    let millisecond = 0;

    // The parsing below tolerates trailing spaces, an exponent in the fraction and any zone offset
    // X.680 46.2–46.3: a GeneralizedTime string needs a date and at least an hour
    if (strict && !/^\d{10}(?:\d{2}){0,2}([.,]\d*)?(Z|[+-]([01]\d|2[0-3])([0-5]\d)?)?$/.test(inputString)) {
      throw new Error("Wrong input string for conversion");
    }

    if (inputString[inputString.length - 1] === "Z") {
      // Convert as UTC time
      timeString = inputString.substring(0, inputString.length - 1);

      isUTC = true;
    } else {
      // Convert as local time
      const number = new Number(inputString[inputString.length - 1]);

      if (isNaN(number.valueOf())) throw new Error("Wrong input string for conversion");

      timeString = inputString;
    }

    if (isUTC) {
      // Check that we do not have a "+" and "-" symbols inside UTC time
      if (timeString.indexOf("+") !== -1) throw new Error("Wrong input string for conversion");

      if (timeString.indexOf("-") !== -1) throw new Error("Wrong input string for conversion");
    } else {
      // Convert as local time
      let multiplier = 1;
      let differencePosition = timeString.indexOf("+");
      let differenceString = "";

      if (differencePosition === -1) {
        differencePosition = timeString.indexOf("-");
        multiplier = -1;
      }

      if (differencePosition !== -1) {
        differenceString = timeString.substring(differencePosition + 1);
        timeString = timeString.substring(0, differencePosition);

        if (differenceString.length !== 2 && differenceString.length !== 4) throw new Error("Wrong input string for conversion");

        let number = parseInt(differenceString.substring(0, 2), 10);

        if (isNaN(number.valueOf())) throw new Error("Wrong input string for conversion");

        hourDifference = multiplier * number;

        if (differenceString.length === 4) {
          number = parseInt(differenceString.substring(2, 4), 10);

          if (isNaN(number.valueOf())) throw new Error("Wrong input string for conversion");

          minuteDifference = multiplier * number;
        }
      }
    }

    // #region Get position of fraction point
    let fractionPointPosition = timeString.indexOf("."); // Check for "full stop" symbol
    if (fractionPointPosition === -1) fractionPointPosition = timeString.indexOf(","); // Check for "comma" symbol
    // #endregion

    // #region Get fraction part
    if (fractionPointPosition !== -1) {
      const fractionPartCheck = new Number(`0${timeString.substring(fractionPointPosition)}`);

      if (isNaN(fractionPartCheck.valueOf())) throw new Error("Wrong input string for conversion");

      fractionPart = fractionPartCheck.valueOf();

      dateTimeString = timeString.substring(0, fractionPointPosition);
    } else dateTimeString = timeString;
    // #endregion

    // #region Parse internal date
    switch (true) {
      case dateTimeString.length === 8: // "YYYYMMDD"
        parser = /(\d{4})(\d{2})(\d{2})/gi;
        if (fractionPointPosition !== -1) throw new Error("Wrong input string for conversion"); // Here we should not have a "fraction point"
        break;
      case dateTimeString.length === 10: // "YYYYMMDDHH"
        parser = /(\d{4})(\d{2})(\d{2})(\d{2})/gi;

        if (fractionPointPosition !== -1) {
          let fractionResult = 60 * fractionPart;
          minute = Math.floor(fractionResult);

          fractionResult = 60 * (fractionResult - minute);
          second = Math.floor(fractionResult);

          fractionResult = 1000 * (fractionResult - second);
          millisecond = Math.floor(fractionResult);
        }
        break;
      case dateTimeString.length === 12: // "YYYYMMDDHHMM"
        parser = /(\d{4})(\d{2})(\d{2})(\d{2})(\d{2})/gi;

        if (fractionPointPosition !== -1) {
          let fractionResult = 60 * fractionPart;
          second = Math.floor(fractionResult);

          fractionResult = 1000 * (fractionResult - second);
          millisecond = Math.floor(fractionResult);
        }
        break;
      case dateTimeString.length === 14: // "YYYYMMDDHHMMSS"
        parser = /(\d{4})(\d{2})(\d{2})(\d{2})(\d{2})(\d{2})/gi;

        if (fractionPointPosition !== -1) {
          const fractionResult = 1000 * fractionPart;
          millisecond = Math.floor(fractionResult);
        }
        break;
      default:
        throw new Error("Wrong input string for conversion");
    }
    // #endregion

    // #region Put parsed values at right places
    const parserArray = parser.exec(dateTimeString);
    if (parserArray === null) throw new Error("Wrong input string for conversion");

    if (strict) {
      // Check the digits as written: the fields below also get the zone offset added
      const [writtenYear, writtenMonth, writtenDay, writtenHour = 0, writtenMinute = 0, writtenSecond = 0] = parserArray.slice(1).map(Number);
      if (checkCalendarTime(writtenYear, writtenMonth, writtenDay, writtenHour, writtenMinute, writtenSecond, true)) {
        throw new Error("Wrong input string for conversion");
      }
    }

    for (let j = 1; j < parserArray.length; j++) {
      switch (j) {
        case 1:
          year = parseInt(parserArray[j], 10);
          break;
        case 2:
          month = parseInt(parserArray[j], 10);
          break;
        case 3:
          day = parseInt(parserArray[j], 10);
          break;
        case 4:
          hour = parseInt(parserArray[j], 10) + hourDifference;
          break;
        case 5:
          minute = parseInt(parserArray[j], 10) + minuteDifference;
          break;
        case 6:
          second = parseInt(parserArray[j], 10);
          break;
        default:
          throw new Error("Wrong input string for conversion");
      }
    }
    // #endregion

    // #region Get final date
    if (isUTC === false) {
      const tempDate = new Date(year, month, day, hour, minute, second, millisecond);

      year = tempDate.getUTCFullYear();
      month = tempDate.getUTCMonth();
      day = tempDate.getUTCDay();
      hour = tempDate.getUTCHours();
      minute = tempDate.getUTCMinutes();
      second = tempDate.getUTCSeconds();
      millisecond = tempDate.getUTCMilliseconds();
    }
    // #endregion

    this.year = year;
    this.month = month;
    this.day = day;
    this.hour = hour;
    this.minute = minute;
    this.second = second;
    this.millisecond = millisecond;
    this.error = "";
  }

  public override toString(encoding: DateStringEncoding = "iso"): string {
    if (encoding === "iso") {
      const outputArray = [];

      outputArray.push(String(this.year).padStart(4, "0"));
      outputArray.push(String(this.month).padStart(2, "0"));
      outputArray.push(String(this.day).padStart(2, "0"));
      outputArray.push(String(this.hour).padStart(2, "0"));
      outputArray.push(String(this.minute).padStart(2, "0"));
      outputArray.push(String(this.second).padStart(2, "0"));
      if (this.millisecond !== 0) {
        outputArray.push(".");
        // DER (X.690 11.7.3) forbids trailing zeros in the fractional seconds
        outputArray.push(String(this.millisecond).padStart(3, "0").replace(/0+$/, ""));
      }
      outputArray.push("Z");

      return outputArray.join("");
    }

    return super.toString(encoding);
  }

  public override toJSON(): GeneralizedTimeJson {
    return {
      ...super.toJSON(),
      millisecond: this.millisecond,
    };
  }
}
