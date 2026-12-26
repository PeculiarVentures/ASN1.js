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

  /**
   * Converts the value to a JavaScript Date.
   *
   * A Date cannot represent a leap second, so for second 60 this returns the last millisecond of second 59 of the same minute:
   * 20161231235960Z gives 2016-12-31T23:59:59.999Z, not the next minute, day or year.
   */
  public override toDate(): Date {
    const isLeapSecond = this.second === 60;
    // Date.UTC() reads the years 0-99 as 1900-1999, the setters do not
    const date = new Date(0);
    date.setUTCFullYear(this.year, this.month - 1, this.day);
    date.setUTCHours(this.hour, this.minute, isLeapSecond ? 59 : this.second, isLeapSecond ? 999 : this.millisecond);
    return date;
  }

  /**
   * Parses a GeneralizedTime string and stores its fields in UTC.
   *
   * A value with `Z` is UTC, and a value with a time difference is converted to UTC.
   * A value with neither is local time and is read in the time zone of the host, so the result depends on that time zone.
   * A leap second (second 60) is accepted only at 23:59 UTC and kept as second 60.
   */
  public override fromString(inputString: string): void {
    // #region Initial variables
    let isUTC = false;

    let timeString = "";
    let dateTimeString = "";
    let fractionDigits = "";

    let parser;

    let hasTimeDifference = false;
    let hourDifference = 0;
    let minuteDifference = 0;

    // Fields that the input string does not contain are zero, also when an instance is parsed again
    this.hour = 0;
    this.minute = 0;
    this.second = 0;
    this.millisecond = 0;
    // #endregion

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
        hasTimeDifference = true;
        differenceString = timeString.substring(differencePosition + 1);
        timeString = timeString.substring(0, differencePosition);

        if (!/^\d{2}(\d{2})?$/.test(differenceString)) throw new Error("Wrong input string for conversion");

        const hours = parseInt(differenceString.substring(0, 2), 10);
        const minutes = differenceString.length === 4 ? parseInt(differenceString.substring(2, 4), 10) : 0;

        if (hours > 23 || minutes > 59) throw new Error("Wrong input string for conversion");

        hourDifference = multiplier * hours;
        minuteDifference = multiplier * minutes;
      }
    }

    // #region Get position of fraction point
    let fractionPointPosition = timeString.indexOf("."); // Check for "full stop" symbol
    if (fractionPointPosition === -1) fractionPointPosition = timeString.indexOf(","); // Check for "comma" symbol
    // #endregion

    // #region Get fraction part
    if (fractionPointPosition !== -1) {
      // Only digits may follow the decimal sign
      fractionDigits = timeString.substring(fractionPointPosition + 1);
      if (!/^\d+$/.test(fractionDigits)) throw new Error("Wrong input string for conversion");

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

        if (fractionPointPosition !== -1) this.setFraction(fractionDigits, 3600000);
        break;
      case dateTimeString.length === 12: // "YYYYMMDDHHMM"
        parser = /(\d{4})(\d{2})(\d{2})(\d{2})(\d{2})/gi;

        if (fractionPointPosition !== -1) this.setFraction(fractionDigits, 60000);
        break;
      case dateTimeString.length === 14: // "YYYYMMDDHHMMSS"
        parser = /(\d{4})(\d{2})(\d{2})(\d{2})(\d{2})(\d{2})/gi;

        if (fractionPointPosition !== -1) this.setFraction(fractionDigits, 1000);
        break;
      default:
        throw new Error("Wrong input string for conversion");
    }
    // #endregion

    // #region Put parsed values at right places
    const parserArray = parser.exec(dateTimeString);
    if (parserArray === null) throw new Error("Wrong input string for conversion");

    for (let j = 1; j < parserArray.length; j++) {
      switch (j) {
        case 1:
          this.year = parseInt(parserArray[j], 10);
          break;
        case 2:
          this.month = parseInt(parserArray[j], 10);
          break;
        case 3:
          this.day = parseInt(parserArray[j], 10);
          break;
        case 4:
          this.hour = parseInt(parserArray[j], 10);
          break;
        case 5:
          this.minute = parseInt(parserArray[j], 10);
          break;
        case 6:
          this.second = parseInt(parserArray[j], 10);
          break;
        default:
          throw new Error("Wrong input string for conversion");
      }
    }
    // #endregion

    // #region Check field ranges
    if (!this.isFieldRangeValid(60)) throw new Error("Wrong input string for conversion");
    // #endregion

    // #region Get final date
    if (isUTC === false) {
      // With a time difference, UTC is the local time minus the difference.
      // Without one, the time is local time, so the result depends on the time zone of the host.
      // Unlike Date.UTC() and the Date constructor with numbers, the UTC setters and a four-digit year in a date-time string do not read the years 0-99 as 1900-1999.
      // A leap second is converted as second 59 and set back to 60, so it stays in the converted minute.
      const isLeapSecond = this.second === 60;
      const second = isLeapSecond ? 59 : this.second;
      let tempDate: Date;

      if (hasTimeDifference) {
        tempDate = new Date(0);
        tempDate.setUTCFullYear(this.year, this.month - 1, this.day);
        tempDate.setUTCHours(this.hour - hourDifference, this.minute - minuteDifference, second, this.millisecond);
      } else {
        // The date and time are read together, so that a clock change at an intermediate local time cannot move the date.
        // A date-time string without an offset is local time.
        const pad = (value: number, length = 2): string => String(value).padStart(length, "0");
        tempDate = new Date(`${pad(this.year, 4)}-${pad(this.month)}-${pad(this.day)}T${pad(this.hour)}:${pad(this.minute)}:${pad(second)}.${pad(this.millisecond, 3)}`);
      }

      this.fromDate(tempDate);
      if (isLeapSecond) {
        // An offset with seconds (such as an old local mean time) does not move the leap second to second 59
        if (this.second !== 59) throw new Error("Wrong input string for conversion");
        this.second = 60;
      }
    }
    // #endregion

    // A leap second is inserted at the end of a UTC day
    if (this.second === 60 && (this.hour !== 23 || this.minute !== 59)) throw new Error("Wrong input string for conversion");
  }

  /**
   * Stores a decimal fraction of an hour, minute or second in the smaller fields.
   * It is converted to whole milliseconds with integer arithmetic and truncated, so that rounding cannot carry it into the next unit.
   * @param digits Digits after the decimal sign
   * @param unitMilliseconds Milliseconds in the unit that the fraction is a part of
   */
  private setFraction(digits: string, unitMilliseconds: number): void {
    const milliseconds = Number((BigInt(digits) * BigInt(unitMilliseconds)) / 10n ** BigInt(digits.length));

    if (unitMilliseconds > 60000) this.minute = Math.floor(milliseconds / 60000);
    if (unitMilliseconds > 1000) this.second = Math.floor(milliseconds / 1000) % 60;
    this.millisecond = milliseconds % 1000;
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
