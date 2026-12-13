import { csvRows, pdfTextLines } from "./studentImport";

export { pdfTextLines };

const key = (v) =>
  String(v ?? "")
    .toLowerCase()
    .replace(/[^a-z0-9]/g, "");

const roomNames = [
  "room",
  "roomno",
  "roomnumber",
  "classroom",
  "classroomnumber",
  "hall",
  "hallnumber",
  "halldesignation",
  "roomname"
];

const rowNames = [
  "rows",
  "row",
  "numberofrows",
  "noofrows"
];

const benchNames = [
  "benches",
  "bench",
  "benchesperrow",
  "numberofbenchesperrow"
];

const seatNames = [
  "seats",
  "seatsperbench",
  "numberofseatsperbench"
];

const capacityNames = [
  "capacity",
  "totalseats",
  "totalcapacity"
];

// Create classroom record
export function makeRoom(
  roomNumber,
  rows,
  benches,
  seats,
  capacity,
  isActive = true
) {
  const name = String(roomNumber ?? "").trim();

  const dims = [
    rows,
    benches,
    seats
  ].map(Number);

  if (
    !name ||
    !dims.every(
      (n) => Number.isSafeInteger(n) && n > 0
    )
  ) {
    return null;
  }

  const total = dims.reduce(
    (a, b) => a * b,
    1
  );

  if (
    !Number.isSafeInteger(total) ||
    total > 10000
  ) {
    return null;
  }

  if (
    capacity !== undefined &&
    String(capacity).trim() &&
    Number(capacity) !== total
  ) {
    return null;
  }

  return {
    roomNumber: name,
    rows: String(dims[0]),
    benches: String(dims[1]),
    seats: String(dims[2]),
    capacity: total,
    isActive
  };
}

// Import classroom records from CSV
export function parseClassroomCSV(text) {

  const lines = csvRows(
    text.replace(/^\uFEFF/, "")
  );

  if (!lines.length) {
    return {
      records: [],
      skipped: 0
    };
  }

  const headers = lines[0].map(key);

  const locate = (values) =>
    headers.findIndex(
      (h) => values.includes(h)
    );

  const room = locate(roomNames);
  const rows = locate(rowNames);
  const benches = locate(benchNames);
  const seats = locate(seatNames);
  const capacity = locate(capacityNames);

  if (
    [room, rows, benches, seats].includes(-1)
  ) {
    return {
      records: [],
      skipped: lines.length - 1,
      missingHeaders: true
    };
  }

  const active = locate([
    "active",
    "isactive",
    "status"
  ]);

  const records = [];

  let skipped = 0;

  for (const line of lines.slice(1)) {

    const enabled =
      active === -1 ||
      !/^(false|no|inactive|disabled|0)$/i.test(
        String(line[active]).trim()
      );

    const item = makeRoom(
      line[room],
      line[rows],
      line[benches],
      line[seats],
      capacity === -1
        ? undefined
        : line[capacity],
      enabled
    );

    if (item) {
      records.push(item);
    } else {
      skipped++;
    }

  }

  return {
    records,
    skipped
  };
}

// Import classroom records from PDF
export function parseClassroomPDF(lines) {

  const records = [];

  let skipped = 0;
  let header = null;

  for (const raw of lines) {

    const line = String(
      raw ?? ""
    ).trim();

    if (!line) continue;

    const lower = line.toLowerCase();

    const roomPos = lower.search(
      /\b(?:room|hall|classroom)\b/
    );

    const rowPos = lower.search(
      /\brows?\b/
    );

    const benchPos = lower.search(
      /\bbenches?\b/
    );

    const seatPos = lower.search(
      /\bseats?\b/
    );

    // Detect PDF table headings
    if (
      roomPos >= 0 &&
      rowPos > roomPos &&
      benchPos > rowPos &&
      seatPos > benchPos
    ) {

      const capacity =
        /\b(?:capacity|total seats)\b/i.test(
          line.slice(seatPos + 4)
        );

      header = {
        capacity,

        serial:
          /\b(?:sl\.?\s*no\.?|s\.?\s*no\.?|serial(?: number)?)\b/i.test(
            line.slice(0, roomPos)
          )
      };

      continue;
    }

    if (!header) continue;

    // Ignore page numbers and footer text
    if (
      /^(?:page\s+\d+|total\b|prepared by\b)/i.test(line)
    ) {
      continue;
    }

    let value = line
      .replace(/\s*\|\s*/g, " ")
      .trim();

    // Remove serial number when present
    if (header.serial) {
      value = value.replace(
        /^\d+[.)]?\s+/,
        ""
      );
    }

    // Extract room number and dimensions
    const match = value.match(
      header.capacity

        ? /^(.+?)\s+(\d+)\s+(\d+)\s+(\d+)\s+(\d+)$/

        : /^(.+?)\s+(\d+)\s+(\d+)\s+(\d+)$/
    );

    if (!match) {

      if (/\d/.test(line)) {
        skipped++;
      }

      continue;
    }

    const item = makeRoom(
      match[1],
      match[2],
      match[3],
      match[4],
      header.capacity
        ? match[5]
        : undefined
    );

    if (item) {
      records.push(item);
    } else {
      skipped++;
    }

  }

  return {
    records,
    skipped,
    missingHeaders: !header
  };
}