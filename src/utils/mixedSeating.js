import {
  createPlan,
  normalizePRN,
  scheduleKey
} from "./studentSeating.js";

const norm = (value) =>
  String(value ?? "").trim().toLowerCase();

// Normalize examination date
function normalizedDate(value) {
  const date = String(value || "").trim();

  const match = date.match(
    /^(\d{2})[\/-](\d{2})[\/-](\d{4})$/
  );

  return match
    ? match[3] + "-" + match[2] + "-" + match[1]
    : date;
}

// Group examinations by date and time
export function sessionKey(exam) {
  return JSON.stringify([
    normalizedDate(exam.date),
    String(exam.startTime || ""),
    String(exam.endTime || "")
  ]);
}

// Collect eligible students
export function collectCandidates(
  exams,
  filters,
  students
) {
  const result = [];
  const used = new Set();

  for (const exam of exams) {

    const key = scheduleKey(exam);
    const filter = filters[key] || {};

    if (!filter.department || !filter.year) {
      throw new Error(
        "Select department and year for every included examination."
      );
    }

    const matched = students.filter(
      (student) =>

        (
          filter.department === "All" ||
          norm(student.department) ===
          norm(filter.department)
        ) &&

        (
          filter.year === "All" ||
          norm(student.year) ===
          norm(filter.year)
        )
    );

    if (!matched.length) {
      throw new Error(
        "No registered students match " +
        (exam.subject || exam.name) +
        "."
      );
    }

    for (const student of matched) {

      const prn = normalizePRN(student.prn);

      if (!prn || used.has(prn)) {
        throw new Error(
          "A student is included in multiple simultaneous examinations or has a duplicate PRN: " +
          (prn || "(missing PRN)") +
          ". Correct the filters or timetable."
        );
      }

      used.add(prn);

      result.push({
        ...student,
        examKey: key,
        examSubject: exam.subject,
        examRevision: exam.revision || "—"
      });
    }
  }

  return result;
}

// Shuffle students
function shuffleList(list) {

  const copy = [...list];

  for (let i = copy.length - 1; i > 0; i--) {

    const j = Math.floor(
      Math.random() * (i + 1)
    );

    [copy[i], copy[j]] = [
      copy[j],
      copy[i]
    ];
  }

  return copy;
}

// Generate mixed seating arrangement
export function generateMixedLayout(
  candidates,
  rooms,
  rules = {}
) {

  const queues = new Map();

  // Group by department, year and examination
  for (const student of candidates) {

    const key = JSON.stringify([
      norm(student.department),
      norm(student.year),
      student.examKey
    ]);

    if (!queues.has(key)) {
      queues.set(key, []);
    }

    queues.get(key).push(student);
  }

  const groups = [...queues.values()].map(
    (queue) => ({
      queue: rules.shuffle
        ? shuffleList(queue)
        : [...queue],

      offset: 0,
      used: 0
    })
  );

  const layout = [];

  let allocated = 0;
  let conflicts = 0;

  // Process each available classroom
  for (const room of rooms) {

    if (allocated >= candidates.length) {
      break;
    }

    const rows = Number(room.rows);
    const benches = Number(room.benches);
    const seats = Number(room.seats);

    if (
      ![rows, benches, seats].every(
        (n) => Number.isSafeInteger(n) && n >= 1
      ) ||
      rows * benches * seats > 10000
    ) {
      throw new Error(
        "Invalid room configuration: " +
        room.roomNumber
      );
    }

    const capacity = Math.min(

      Number(room.capacity) > 0
        ? Number(room.capacity)
        : rows * benches * seats,

      rows * benches * seats
    );

    // Create classroom matrix
    const grid = Array.from(
      { length: rows },

      () => Array.from(
        { length: benches },
        () => Array(seats).fill(null)
      )
    );

    const flat = grid.map(
      (row) => row.flat()
    );

    let roomUsed = 0;
    let lastGroup = null;

    // Allocate students to each seat
    for (let r = 0; r < rows; r++) {

      for (
        let c = 0;
        c < benches * seats;
        c++
      ) {

        if (
          roomUsed >= capacity ||
          allocated >= candidates.length
        ) {
          continue;
        }

        const neighbors = [];

        // Check horizontal neighbors
        if (
          rules.horizontal !== false &&
          c > 0
        ) {
          neighbors.push(flat[r][c - 1]);
        }

        // Check vertical neighbors
        if (
          rules.vertical !== false &&
          r > 0
        ) {
          neighbors.push(flat[r - 1][c]);
        }

        // Check diagonal neighbors
        if (rules.diagonal && r > 0) {

          neighbors.push(
            flat[r - 1][c - 1],
            flat[r - 1][c + 1]
          );
        }

        let chosen = null;
        let best = Infinity;
        let localConflicts = 0;

        // Find most suitable department/year group
        for (const group of groups) {

          if (
            group.offset >= group.queue.length
          ) {
            continue;
          }

          const candidate =
            group.queue[group.offset];

          const deptConflicts =
            neighbors.filter(
              (n) =>
                n &&
                norm(n.department) ===
                norm(candidate.department)
            ).length;

          // Prefer different departments
          // and rotate available student groups
          const score =
            deptConflicts * 100000 +
            (group === lastGroup ? 1000 : 0) +
            group.used;

          if (score < best) {

            chosen = group;
            best = score;
            localConflicts = deptConflicts;

          }
        }

        if (!chosen) continue;

        const student =
          chosen.queue[chosen.offset++];

        chosen.used++;

        lastGroup = chosen;

        grid[r][Math.floor(c / seats)][c % seats] =
          student;

        flat[r][c] = student;

        conflicts += localConflicts;

        allocated++;
        roomUsed++;

      }
    }

    // Save classroom arrangement
    if (roomUsed) {

      layout.push({
        roomNumber: room.roomNumber,
        grid,
        capacity,
        allocated: roomUsed
      });

    }
  }

  return {
    layout,
    allocated,
    unallocated:
      candidates.length - allocated,
    conflicts
  };
}

// Create separate published plans
// for each examination in the session
export function createSessionPlans(
  exams,
  layout
) {

  return exams.map((exam) => {

    const key = scheduleKey(exam);

    const examLayout = layout

      .filter((room) =>
        room.grid.flat(2).some(
          (s) => s?.examKey === key
        )
      )

      .map((room) => ({
        ...room,

        grid: room.grid.map(
          (row) => row.map(
            (bench) => bench.map(
              (student) =>
                student?.examKey === key
                  ? student
                  : null
            )
          )
        )
      }));

    return createPlan(exam, examLayout);

  });
}

// Check whether examination times overlap
function overlaps(a, b) {

  if (
    normalizedDate(a.date) !==
    normalizedDate(b.date)
  ) {
    return false;
  }

  if (
    !a.startTime ||
    !a.endTime ||
    !b.startTime ||
    !b.endTime
  ) {
    return true;
  }

  return (
    a.startTime < b.endTime &&
    b.startTime < a.endTime
  );
}

// Merge published plans without double booking
export function mergeSessionPlans(
  existing,
  newPlans,
  allExams
) {

  const keys = new Set(
    newPlans.map((p) => p.key)
  );

  const others = existing.filter(
    (p) => !keys.has(p.key)
  );

  const byKey = new Map(
    allExams.map((exam) => [
      scheduleKey(exam),
      exam
    ])
  );

  for (const plan of newPlans) {

    const exam = byKey.get(plan.key);

    for (const other of others) {

      const otherExam =
        byKey.get(other.key);

      if (
        !exam ||
        !otherExam ||
        !overlaps(exam, otherExam)
      ) {
        continue;
      }

      const occupied = new Set(

        (other.seats || []).map(
          (s) => JSON.stringify([
            String(s.room),
            s.row,
            s.bench,
            s.seat
          ])
        )

      );

      const prns = new Set(

        (other.seats || []).map(
          (s) => normalizePRN(s.prn)
        )

      );

      const hasConflict = plan.seats.some(
        (s) =>

          occupied.has(
            JSON.stringify([
              String(s.room),
              s.row,
              s.bench,
              s.seat
            ])
          ) ||

          prns.has(normalizePRN(s.prn))
      );

      if (hasConflict) {

        throw new Error(
          "This would double-book a seat or student in another published overlapping exam. Include all matching exams or choose different halls."
        );

      }
    }
  }

  return [
    ...others,
    ...newPlans
  ];
}

// Generate hall-wise allocation report
export function hallReport(layout) {

  return layout.map((room) => {

    const groups = new Map();

    for (const student of room.grid.flat(2)) {

      if (!student) continue;

      const k = JSON.stringify([
        student.examRevision,
        student.department,
        student.year
      ]);

      if (!groups.has(k)) {

        groups.set(k, {
          revision: student.examRevision,
          department: student.department,
          year: student.year,
          prns: []
        });

      }

      groups.get(k).prns.push(student.prn);

    }

    return {
      room: room.roomNumber,
      capacity: room.capacity,
      allocated: room.allocated,

      groups: [...groups.values()].map(
        (g) => ({
          ...g,

          prns: g.prns.sort(
            (a, b) =>
              String(a).localeCompare(
                String(b),
                undefined,
                { numeric: true }
              )
          )
        })
      )
    };

  });
}