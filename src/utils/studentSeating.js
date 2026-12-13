// Local-browser demonstration storage. Not a secure shared database.
export const STUDENTS_KEY = "college-seating-students";
export const EXAMS_KEY = "college-seating-exams";
export const GROUPS_KEY = "college-examination-groups";
export const ALLOCATIONS_KEY = "college-published-seating";
export const STUDENT_DEMO_PASSWORD = "Student@123";

export function readList(key, storage = localStorage) {
  try {
    const data = JSON.parse(storage.getItem(key) || "[]");
    return Array.isArray(data) ? data : [];
  } catch {
    return [];
  }
}

// Only schedules belonging to existing examinations are active.
export function activeSchedules(exams, groups) {
  const ids = new Set(groups.map((group) => group.id));
  return exams.filter((exam) => !exam.groupId || ids.has(exam.groupId));
}

export function readActiveExams(storage = localStorage) {
  return activeSchedules(readList(EXAMS_KEY, storage), readList(GROUPS_KEY, storage));
}

// Called only after the administrator confirms deletion.
export function removePublishedPlans(schedules, storage = localStorage) {
  if (!schedules.length) return;
  const raw = JSON.parse(storage.getItem(ALLOCATIONS_KEY) || "[]");
  if (!Array.isArray(raw)) throw new Error("Invalid seating data.");
  const keys = new Set(schedules.map(scheduleKey));
  storage.setItem(ALLOCATIONS_KEY, JSON.stringify(raw.filter((plan) => !keys.has(plan.key))));
}

export const normalizePRN = (value) => String(value ?? "").trim().toUpperCase();

export function findStudent(prn, students = readList(STUDENTS_KEY)) {
  const normalized = normalizePRN(prn);
  if (!normalized) return null;
  return students.find((student) => normalizePRN(student.prn) === normalized) || null;
}

export function scheduleKey(exam) {
  // Newer schedules have unique internal exam codes; older schedules
  // may reuse codes, so include the actual schedule details as well.
  return JSON.stringify([
    exam.groupId || "", exam.examCode || "", exam.subjectCode || "",
    exam.date || "", exam.startTime || "", exam.endTime || ""
  ]);
}

// Zero-based column index becomes A, B, ... Z, AA, AB, etc.
export function columnLabel(index) {
  let number = index + 1;
  let label = "";
  while (number > 0) {
    number--;
    label = String.fromCharCode(65 + number % 26) + label;
    number = Math.floor(number / 26);
  }
  return label;
}

// Count seats across all benches in a row.
export function seatLabel(rowIndex, row, benchIndex, seatIndex) {
  const column = row.slice(0, benchIndex).reduce((total, bench) =>
    total + (Array.isArray(bench) ? bench.length : bench), 0) + seatIndex + 1;
  return columnLabel(column - 1) + (rowIndex + 1);
}

export function createPlan(exam, layout) {
  const seats = [];
  const prns = new Set();
  for (const room of layout) {
    room.grid.forEach((row, r) => row.forEach((bench, b) =>
      bench.forEach((student, s) => {
        if (!student) return;
        const prn = normalizePRN(student.prn);
        if (!prn || prns.has(prn)) throw new Error("Missing or duplicate PRN. Correct the student records before publishing.");
        prns.add(prn);
        seats.push({
          prn, room: room.roomNumber, row: r + 1, bench: b + 1, seat: s + 1,
          rowLabel: String(r + 1), seatLabel: seatLabel(r, row, b, s)
        });
      })
    ));
  }
  if (!seats.length) throw new Error("No allocated seats to publish.");
  // Store the actual room geometry, but no other students' names.
  const rooms = layout.map((room) => ({
    roomNumber: room.roomNumber,
    rows: room.grid.map((row) => row.map((bench) => bench.length))
  }));
  return { key: scheduleKey(exam), publishedAt: new Date().toISOString(), seats, rooms };
}

export function savePlan(plan, storage = localStorage) {
  const all = readList(ALLOCATIONS_KEY, storage);
  const next = [...all.filter((item) => item.key !== plan.key), plan];
  storage.setItem(ALLOCATIONS_KEY, JSON.stringify(next));
}

export function getStudentAllocations(prn, plans = readList(ALLOCATIONS_KEY), exams = readActiveExams()) {
  const normalized = normalizePRN(prn);
  if (!normalized) return [];
  return plans.flatMap((plan) => {
    const exam = exams.find((item) => scheduleKey(item) === plan.key);
    if (!exam || !Array.isArray(plan.seats)) return [];
    const seat = plan.seats.find((item) => item.prn === normalized);
    if (!seat) return [];
    const roomMap = Array.isArray(plan.rooms)
      ? plan.rooms.find((room) => String(room.roomNumber) === String(seat.room))
      : null;
    return [{ ...seat, key: plan.key, exam, roomMap, publishedAt: plan.publishedAt }];
  }).sort((a, b) => (a.exam.date || "").localeCompare(b.exam.date || ""));
}
