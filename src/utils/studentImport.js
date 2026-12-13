const DEPARTMENTS = [
  [
    "Computer Hardware Engineering",
    /\bcomputer hardware(?: engineering)?\b|\bCHE\b/i
  ],
  [
    "Computer Engineering",
    /\bcomputer (?:science(?: and engineering)?|engineering)\b|\b(?:COE|CT|CSE)\b/i
  ],
  [
    "Electronics Engineering",
    /\belectronics(?: and communication)?(?: engineering)?\b|\bECE\b/i
  ],
  [
    "Electrical Engineering",
    /\belectrical(?: and electronics)?(?: engineering)?\b|\bEEE\b/i
  ],
  [
    "Mechanical Engineering",
    /\bmechanical(?: engineering)?\b|\bME\b/i
  ],
  [
    "Civil Engineering",
    /\bcivil(?: engineering)?\b|\bCE\b/i
  ],
  [
    "Instrumentation Engineering",
    /\binstrumentation(?: and control)?(?: engineering)?\b|\bIE\b/i
  ]
];

const clean = (value) =>
  String(value ?? "").trim();

const headerKey = (value) =>
  clean(value)
    .toLowerCase()
    .replace(/[^a-z0-9]/g, "");

const yearLabel = (n) =>
  ["", "1st Year", "2nd Year", "3rd Year"][n] || "";

// Detect department
export function detectDepartment(text) {
  const source = clean(text);

  return DEPARTMENTS.find(
    ([, regex]) => regex.test(source)
  )?.[0] || "";
}

// Detect year or semester
export function detectYear(text, allowBare = false) {
  const source = clean(text);

  const year =
    source.match(
      /\b(?:year|class)\s*[:=-]?\s*(1|2|3|I{1,3}|first|second|third)\b/i
    ) ||
    source.match(
      /\b(1(?:st)?|2(?:nd)?|3(?:rd)?|I{1,3}|first|second|third)\s*(?:year)\b/i
    );

  if (year) {
    const key = year[1].toLowerCase();

    const years = {
      first: 1,
      second: 2,
      third: 3,
      i: 1,
      ii: 2,
      iii: 3
    };

    return yearLabel(
      years[key] || parseInt(key, 10)
    );
  }

  const semester =
    source.match(
      /\b(?:semester|sem|s)\s*[:=-]?\s*([1-6])\b/i
    ) ||
    source.match(
      /\b([1-6])(?:st|nd|rd|th)?\s+semester\b/i
    );

  if (semester) {
    return yearLabel(
      Math.ceil(Number(semester[1]) / 2)
    );
  }

  if (allowBare && /^[1-3]$/.test(source)) {
    return yearLabel(Number(source));
  }

  return "";
}

// Read CSV rows
export function csvRows(text) {
  const rows = [];

  let row = [];
  let value = "";
  let quoted = false;

  const delimiter = text
    .split(/\r?\n/)[0]
    .includes("\t")
      ? "\t"
      : ",";

  for (let i = 0; i < text.length; i++) {
    const ch = text[i];

    if (ch === '"') {
      if (quoted && text[i + 1] === '"') {
        value += '"';
        i++;
      } else {
        quoted = !quoted;
      }
    } else if (!quoted && ch === delimiter) {

      row.push(value);
      value = "";

    } else if (!quoted && ch === "\n") {

      row.push(value);
      rows.push(row);
      row = [];
      value = "";

    } else if (ch !== "\r") {

      value += ch;

    }
  }

  if (value || row.length) {
    row.push(value);
    rows.push(row);
  }

  return rows.filter((cells) =>
    cells.some((cell) => clean(cell))
  );
}

// Validate student records
const prnValid = (prn) =>
  /^(?=.*\d)[a-z0-9]{6,20}$/i.test(prn);

const nameValid = (name) =>
  /\p{L}/u.test(name) &&
  name.length > 1;

// Import students from CSV
export function parseCSV(text) {

  const rows = csvRows(
    text.replace(/^\uFEFF/, "")
  );

  if (!rows.length) {
    return {
      records: [],
      skipped: 0
    };
  }

  const headers = rows[0].map(headerKey);

  const index = (names) =>
    headers.findIndex((h) => names.includes(h));

  const p = index([
    "prn",
    "prnnumber",
    "regno",
    "registernumber",
    "registerno",
    "registrationnumber",
    "registrationno",
    "rollnumber",
    "rollno",
    "studentid"
  ]);

  const n = index([
    "name",
    "studentname",
    "fullname",
    "nameofthecandidate",
    "nameofstudent",
    "candidatename"
  ]);

  const d = index([
    "department",
    "dept",
    "branch",
    "programme",
    "program",
    "course"
  ]);

  const y = index([
    "year",
    "class",
    "classyear",
    "academicyear",
    "studyyear",
    "yearofstudy",
    "semester",
    "sem"
  ]);

  if (p < 0 || n < 0 || d < 0 || y < 0) {
    return {
      records: [],
      skipped: Math.max(0, rows.length - 1),
      missingHeaders: true
    };
  }

  const records = [];
  let skipped = 0;

  for (const cells of rows.slice(1)) {

    const prn = clean(cells[p]);
    const name = clean(cells[n]);

    const department =
      detectDepartment(cells[d]) ||
      clean(cells[d]);

    const semesterColumn =
      ["semester", "sem"].includes(headers[y]);

    const year = semesterColumn
      ? detectYear(
          "Semester " + clean(cells[y])
        ) || detectYear(cells[y])
      : detectYear(cells[y], true);

    if (
      prnValid(prn) &&
      nameValid(name) &&
      department &&
      year
    ) {
      records.push({
        prn,
        name,
        department,
        year
      });
    } else {
      skipped++;
    }
  }

  return { records, skipped };
}

// Extract PDF text line by line
export function pdfTextLines(items) {

  const lines = [];

  for (const item of items) {

    if (!item.str || !item.transform) {
      continue;
    }

    const x = item.transform[4];
    const y = item.transform[5];

    let line = lines.find(
      (existing) =>
        Math.abs(existing.y - y) <= 2
    );

    if (!line) {
      line = {
        y,
        parts: []
      };

      lines.push(line);
    }

    line.parts.push({
      x,
      text: item.str
    });
  }

  return lines
    .sort((a, b) => b.y - a.y)
    .map((line) =>
      line.parts
        .sort((a, b) => a.x - b.x)
        .map((part) => part.text)
        .join(" ")
        .trim()
    );
}

// Import students from PDF
export function parsePDFLines(lines) {

  let department = "";
  let year = "";

  const records = [];
  let skipped = 0;

  for (const raw of lines) {

    const line = clean(raw);

    if (!line) continue;

    const tokens = [
      ...line.matchAll(
        /\b(?=[A-Z0-9]{6,20}\b)(?=[A-Z0-9]*\d)[A-Z0-9]{6,20}\b/gi
      )
    ];

    const found = tokens.find(
      (match) => prnValid(match[0])
    );

    // Detect department and year headers
    if (!found) {

      const nextDept =
        detectDepartment(line);

      const nextYear =
        detectYear(line);

      if (nextDept && nextDept !== department) {
        department = nextDept;
        year = "";
      }

      if (nextYear) {
        year = nextYear;
      }

      continue;
    }

    const rowDepartment =
      detectDepartment(line) || department;

    const rowYear =
      detectYear(line) || year;

    let before = line
      .slice(0, found.index)
      .replace(/^\s*\d{1,4}[.)]?\s*/, "")
      .trim();

    let after = line
      .slice(found.index + found[0].length)
      .trim();

    // Remove department and year from name
    const cleanName = (value) => {

      let name = value;

      for (const [, regex] of DEPARTMENTS) {
        name = name.replace(regex, " ");
      }

      return name
        .replace(
          /\b(?:department|branch|programme|program|course|year|class|semester|sem)\s*[:=-]?\s*(?:[1-6]|I{1,3}|first|second|third)?\b/gi,
          " "
        )
        .replace(
          /\b(?:[1-3](?:st|nd|rd)|first|second|third|S[1-6])\b/gi,
          " "
        )
        .replace(
          /^[\s,:;|-]+|[\s,:;|-]+$/g,
          ""
        )
        .replace(/\s+/g, " ")
        .trim();
    };

    const afterName = cleanName(after);

    const name = nameValid(afterName)
      ? afterName
      : cleanName(before);

    if (
      prnValid(found[0]) &&
      nameValid(name) &&
      rowDepartment &&
      rowYear
    ) {
      records.push({
        prn: found[0],
        name,
        department: rowDepartment,
        year: rowYear
      });
    } else {
      skipped++;
    }
  }

  return {
    records,
    skipped
  };
}