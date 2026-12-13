export function searchPortal(query, data, keyForExam) {

  const terms = String(query ?? "")
    .trim()
    .toLowerCase()
    .split(/\s+/)
    .filter(Boolean);

  if (!terms.length) return [];

  const results = [];

  const add = (
    kind,
    title,
    subtitle,
    target,
    extra = ""
  ) => {

    const text = [
      kind,
      title,
      subtitle,
      extra
    ].join(" ").toLowerCase();

    if (terms.every((part) => text.includes(part))) {

      results.push({
        kind,
        title,
        subtitle,
        target,

        score:
          String(title).toLowerCase() ===
          query.trim().toLowerCase()
            ? 0
            : 1
      });

    }
  };

  const {
    students = [],
    rooms = [],
    groups = [],
    exams = [],
    options = {},
    plans = []
  } = data;

  // Search website modules

  [
    [
      "Dashboard",
      "dashboard",
      "Overview"
    ],
    [
      "Examinations",
      "exam",
      "Examination selection, series, semester and schedules"
    ],
    [
      "Students",
      "students",
      "Student records directory"
    ],
    [
      "Classrooms",
      "classrooms",
      "Classroom and hall configuration"
    ],
    [
      "Seating Arrangement",
      "seating",
      "Generate and publish examination seating"
    ]

  ].forEach(([title, page, subtitle]) => {

    add(
      "Module",
      title,
      subtitle,
      {
        type: "module",
        page
      }
    );

  });

  // Search students

  students.forEach((student) => {

    add(
      "Student",

      student.name || student.prn,

      [
        student.prn,
        student.department,
        student.year
      ].filter(Boolean).join(" · "),

      {
        type: "student",
        prn: String(student.prn)
      }
    );

  });

  // Search classrooms

  rooms.forEach((room) => {

    add(
      "Classroom",

      String(room.roomNumber),

      [
        room.capacity + " seats",

        room.isActive === false
          ? "Inactive"
          : "Active"

      ].join(" · "),

      {
        type: "room",
        room: String(room.roomNumber)
      },

      "hall room classroom"
    );

  });

  // Search examination types

  (options.types || []).forEach((type) => {

    add(
      "Examination type",
      type,
      "Examination selection",

      {
        type: "option",
        examType: type
      }
    );

  });

  // Search schemes and revisions

  (options.schemes || []).forEach((scheme) => {

    add(
      "Scheme",
      scheme,
      "Revision / examination selection",

      {
        type: "option",
        revision: scheme
      }
    );

  });

  // Search series and semester examinations

  groups.forEach((group) => {

    add(
      "Examination",

      group.title,

      [
        group.examType || "Diploma",
        group.revision,
        group.code
      ].filter(Boolean).join(" · "),

      {
        type: "group",
        id: group.id
      }
    );

  });

  // Search examination subjects and schedules

  exams.forEach((exam) => {

    add(
      "Subject / schedule",

      exam.subject || exam.name,

      [
        exam.subjectCode,
        exam.name,
        exam.date,
        exam.parentExamCode,
        exam.revision
      ].filter(Boolean).join(" · "),

      {
        type: "schedule",
        groupId: exam.groupId || "legacy",
        key: keyForExam(exam)
      },

      exam.examCode
    );

  });

  // Create examination lookup

  const examMap = new Map(
    exams.map((exam) => [
      keyForExam(exam),
      exam
    ])
  );

  // Create student lookup

  const studentMap = new Map(

    students.map((student) => [

      String(student.prn)
        .trim()
        .toUpperCase(),

      student

    ])

  );

  // Search published seating allocations

  plans.forEach((plan) => {

    const exam = examMap.get(plan.key);

    if (!exam || !Array.isArray(plan.seats)) {
      return;
    }

    plan.seats.forEach((seat) => {

      const student = studentMap.get(

        String(seat.prn)
          .trim()
          .toUpperCase()

      );

      if (!student) return;

      add(
        "Seating allocation",

        student.name || seat.prn,

        [
          seat.prn,
          exam.subject,
          exam.date,
          "Room " + seat.room,
          "Row " + seat.row,
          "Bench " + seat.bench,
          "Seat " + (seat.seatLabel || seat.seat)

        ].filter(Boolean).join(" · "),

        {
          type: "student",
          prn: String(student.prn)
        }
      );

    });

  });

  // Sort results and display up to 30 matches

  return results
    .sort((a, b) => a.score - b.score)
    .slice(0, 30);

}