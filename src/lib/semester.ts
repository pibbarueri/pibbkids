import { today } from "@/lib/dates";

/**
 * School semesters, the single source for every report and semester table: "YYYY-1" runs
 * February to June and "YYYY-2" August to mid-December. January, July and the last two
 * Sundays of December have no lessons. No Prisma here, so client components can use it.
 */

/** UTC bounds, both inclusive. December 18 to 31 always holds exactly two Sundays. */
export function semesterRange(semester: string) {
  const [year, half] = semester.split("-").map(Number);
  return half === 1
    ? { start: new Date(Date.UTC(year, 1, 1)), end: new Date(Date.UTC(year, 5, 30, 23, 59, 59)) }
    : { start: new Date(Date.UTC(year, 7, 1)), end: new Date(Date.UTC(year, 11, 17, 23, 59, 59)) };
}

/**
 * The semester in progress or, on vacation, the one that just ended: January is still last
 * year's 2nd semester and July the 1st. For attendance, which looks back.
 */
export function currentSemester(date = today()) {
  const year = date.getUTCFullYear();
  const month = date.getUTCMonth();
  if (month === 0) return `${year - 1}-2`;
  return `${year}-${month < 7 ? 1 : 2}`;
}

/**
 * The semester in progress or, on vacation, the one about to start: January is already the
 * 1st semester and July the 2nd. For Escalas and Aulas, which are planned ahead.
 */
export function planningSemester(date = today()) {
  return `${date.getUTCFullYear()}-${date.getUTCMonth() < 6 ? 1 : 2}`;
}

export function isSemester(value: string | undefined): value is string {
  return !!value && /^\d{4}-[12]$/.test(value);
}

/** Semesters with lessons on or after `since`, up to the current one, newest first. */
export function semesterOptionsSince(since: Date, now = today()) {
  const options = [currentSemester(now)];
  let [year, half] = options[0].split("-").map(Number);
  for (;;) {
    if (half === 2) half = 1;
    else {
      half = 2;
      year--;
    }
    const semester = `${year}-${half}`;
    if (semesterRange(semester).end < since) return options;
    options.push(semester);
  }
}

export function semesterLabel(semester: string) {
  const [year, half] = semester.split("-");
  return `${half}º semestre ${year}`;
}
