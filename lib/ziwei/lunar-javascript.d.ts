declare module 'lunar-javascript' {
  class Lunar {
    getYear(): number;
    getMonth(): number;  // negative = leap month
    getDay(): number;
    getYearGan(): string;
    getYearZhi(): string;
    getMonthGan(): string;
    getMonthZhi(): string;
    getDayGan(): string;
    getDayZhi(): string;
    getEightChar(): EightChar;
  }

  class EightChar {
    getYear(): string;   // 年柱干支，如 "庚午"
    getMonth(): string;
    getDay(): string;
    getTime(): string;
    getDayGan(): string;
    getDayZhi(): string;
    getYun(gender: number, sect?: number): Yun;  // 1=男, 0=女
  }

  class Yun {
    getStartYear(): number;   // 出生后几年起运
    getStartMonth(): number;
    getStartDay(): number;
    getDaYun(): DaYun[];
  }

  class DaYun {
    getStartAge(): number;
    getStartYear(): number;   // 公历起始年
    getGanZhi(): string;      // 本运（起运前）为空串
    getLiuNian(): LiuNian[];
  }

  class LiuNian {
    getYear(): number;
    getAge(): number;
    getGanZhi(): string;
  }

  class Solar {
    static fromYmd(year: number, month: number, day: number): Solar;
    static fromYmdHms(year: number, month: number, day: number, hour: number, minute: number, second: number): Solar;
    getLunar(): Lunar;
  }
}
