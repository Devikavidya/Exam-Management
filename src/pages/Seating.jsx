import { useState, useEffect } from "react";
import {
  Armchair,
  Printer,
  Sparkles,
  Settings,
  Layers,
  CheckCircle2,
  SlidersHorizontal,
  School,
  BookOpen,
  Users,
  ShieldCheck
} from "lucide-react";

import { scheduleKey, readList, ALLOCATIONS_KEY, readActiveExams, columnLabel, seatLabel } from "../utils/studentSeating";

import { detectDepartment, detectYear } from "../utils/studentImport";
import { sessionKey, collectCandidates, generateMixedLayout, createSessionPlans, mergeSessionPlans, hallReport } from "../utils/mixedSeating";

const EXAMS_STORAGE_KEY = "college-seating-exams";
const ROOMS_STORAGE_KEY = "college-seating-rooms";
const STUDENTS_STORAGE_KEY = "college-seating-students";

const normalized = (value) => String(value ?? "").trim().toLowerCase();

function inferExamFilters(exam, departments) {
  if (!exam) return { department: "", year: "" };
  const description = [exam.subject, exam.name].filter(Boolean).join(" ");
  const explicitDepartment = String(exam.department || "").trim();
  const knownDepartment = explicitDepartment ? detectDepartment(explicitDepartment) || explicitDepartment : "";
  const exact = departments.find((name) => normalized(name) === normalized(knownDepartment));
  const matching = departments.filter((name) => normalized(description).includes(normalized(name)))
    .sort((a, b) => b.length - a.length);
  let department = exact || "";
  if (!department && matching.length) {
    // A longer department name may contain a shorter one. Reject genuinely ambiguous matches.
    const best = matching[0];
    if (matching.every((name) => normalized(best).includes(normalized(name)))) department = best;
  }
  const year = detectYear(exam.year, true) ||
    (exam.semester ? detectYear("Semester " + exam.semester) || detectYear(exam.semester) : "") ||
    detectYear(exam.subject) || detectYear(exam.name);
  return { department, year };
}

function matchesStudent(student, department, year) {
  return Boolean(department && year) &&
    (department === "All" || normalized(student.department) === normalized(department)) &&
    (year === "All" || normalized(student.year) === normalized(year));
}

function Seating() {
  const [exams, setExams] = useState([]);
  const [rooms, setRooms] = useState([]);
  const [students, setStudents] = useState([]);

  // Form selections
  const [selectedSession, setSelectedSession] = useState("");
  const [includedKeys, setIncludedKeys] = useState([]);
  const [filters, setFilters] = useState({});
  const [selectedRoom, setSelectedRoom] = useState("All");


  // Arrangement settings
  const [shuffle, setShuffle] = useState(true);
  const [separateHorizontal, setSeparateHorizontal] = useState(true);
  const [separateVertical, setSeparateVertical] = useState(true);
  const [blockDiagonal, setBlockDiagonal] = useState(false);

  // Generated results
  const [generatedLayout, setGeneratedLayout] = useState(null);
  const [generatedExams, setGeneratedExams] = useState([]);
  const [generation, setGeneration] = useState(null);
  const [statusMessage, setStatusMessage] = useState("");

  // Load dynamic data from localStorage
  useEffect(() => {
    try {
      setExams(readActiveExams());

      const savedRooms = JSON.parse(localStorage.getItem(ROOMS_STORAGE_KEY) || "[]");
      setRooms(Array.isArray(savedRooms) ? savedRooms : []);

      const savedStudents = JSON.parse(localStorage.getItem(STUDENTS_STORAGE_KEY) || "[]");
      setStudents(Array.isArray(savedStudents) ? savedStudents : []);
    } catch (err) {
      console.error("Error loading seating data:", err);
    }
    const refreshExams = (event) => {
      if (event.key === EXAMS_STORAGE_KEY || event.key === "college-examination-groups" || event.key === null) {
        setExams(readActiveExams());
        setSelectedSession("");
        setIncludedKeys([]);
        setFilters({});
        setGeneratedLayout(null);
        setGeneratedExams([]);
        setGeneration(null);
        setStatusMessage("");
      }
    };
    window.addEventListener("storage", refreshExams);
    return () => window.removeEventListener("storage", refreshExams);
  }, []);

  const departments = [...new Set(students.map((student) => String(student.department || "").trim()).filter(Boolean))].sort();
  const years = [...new Set(["1st Year", "2nd Year", "3rd Year", ...students.map((student) => String(student.year || "").trim()).filter(Boolean)])];
  const sessions = [...new Map(exams.filter((exam) => exam.date && exam.startTime && exam.endTime)
    .map((exam) => [sessionKey(exam), exam])).values()].sort((a,b) => (a.date + a.startTime).localeCompare(b.date + b.startTime));
  const sessionExams = exams.filter((exam) => sessionKey(exam) === selectedSession);
  const includedExams = sessionExams.filter((exam) => includedKeys.includes(scheduleKey(exam)));
  const countExam = (exam) => {
    const filter = filters[scheduleKey(exam)] || {};
    return students.filter((student) => matchesStudent(student, filter.department, filter.year)).length;
  };
  const eligibleCount = includedExams.reduce((sum, exam) => sum + countExam(exam), 0);

  const clearPreview = () => {
    setGeneratedLayout(null); setGeneratedExams([]); setGeneration(null); setStatusMessage("");
  };

  const selectSession = (key) => {
    setSelectedSession(key);
    clearPreview();
    const selected = exams.filter((exam) => sessionKey(exam) === key);
    setIncludedKeys(selected.map(scheduleKey));
    setFilters(Object.fromEntries(selected.map((exam) => [scheduleKey(exam), inferExamFilters(exam, departments)])));
  };

  const changeFilter = (key, field, value) => {
    setFilters((prev) => ({...prev, [key]: {...prev[key], [field]: value}}));
    clearPreview();
  };

  const generateSeating = () => {
    clearPreview();
    try {
      if (!includedExams.length) throw new Error("Select an exam session and at least one examination.");
      const activeRooms = rooms.filter((room) => room.isActive !== false &&
        (selectedRoom === "All" || String(room.roomNumber) === String(selectedRoom)));
      if (!activeRooms.length) throw new Error("Select an active classroom.");
      const candidates = collectCandidates(includedExams, filters, students);
      const result = generateMixedLayout(candidates, activeRooms, {shuffle, horizontal: separateHorizontal, vertical: separateVertical, diagonal: blockDiagonal});
      setGeneratedLayout(result.layout);
      setGeneration(result);
      setGeneratedExams(includedExams);
      setStatusMessage("Allocated " + result.allocated + " of " + candidates.length + " students. " +
        (result.unallocated ? result.unallocated + " remain unallocated; choose more halls before publishing. " : "") +
        (result.conflicts ? result.conflicts + " same-department neighbor conflicts remain; review the arrangement." : "No enabled same-department adjacency conflicts."));
    } catch (err) { setStatusMessage("❌ " + err.message); }
  };

  const publishSeating = () => {
    if (!generation || !generatedLayout || !generatedExams.length) return;
    if (generation.unallocated) { setStatusMessage("❌ Allocate all students before publishing."); return; }
    try {
      const plans = createSessionPlans(generatedExams, generatedLayout);
      const existing = JSON.parse(localStorage.getItem(ALLOCATIONS_KEY) || "[]");
      if (!Array.isArray(existing)) throw new Error("Invalid saved seating data.");
      const next = mergeSessionPlans(existing, plans, exams);
      if (!window.confirm("Publish this mixed seating session for " + generation.allocated + " students? This replaces previously published plans for the included examinations only." + (generation.conflicts ? "\nWarning: some adjacency conflicts remain." : ""))) return;
      localStorage.setItem(ALLOCATIONS_KEY, JSON.stringify(next));
      setStatusMessage("✅ Published " + plans.length + " examination plans for " + generation.allocated + " students. Student portal maps now reflect the shared halls.");
    } catch (err) { setStatusMessage("❌ Unable to publish: " + err.message); }
  };

  const handlePrint = () => {
    window.print();
  };

  return (
    <div style={{ maxWidth: "1280px", margin: "0 auto" }}>
      <div className="page-header-block">
        <h1 className="page-header-title">Seating Arrangement Matrix</h1>
        <p className="page-header-subtitle">Configure examination rules, select active halls, and generate automated seat matrices</p>
        <div className="title-accent-bar" />
      </div>

      {/* Showcase Grid (Left Configuration Card, Right Live Preview Card) */}
      <div className="seating-showcase-grid">
        {/* Left Side: Configuration Card */}
        <div className="form-card" style={{ marginTop: 0, width: "100%", maxWidth: "100%" }}>
          <div className="form-card-header">
            <SlidersHorizontal size={22} color="#166534" />
            <h2>Matrix Configuration</h2>
          </div>

          <div style={{ marginBottom: 18 }}>
            <label>Select Examination Session (Date & Time)</label>
            <select value={selectedSession} onChange={(e) => selectSession(e.target.value)}>
              <option value="">Select an exam session</option>
              {sessions.map((exam) => <option key={sessionKey(exam)} value={sessionKey(exam)}>{exam.date} · {exam.startTime} – {exam.endTime} ({exams.filter((item) => sessionKey(item) === sessionKey(exam)).length} exams)</option>)}
            </select>
          </div>
          {sessionExams.length > 0 && <div style={{ marginBottom: 18 }}>
            <h3 style={{ color: "#166534" }}>Examinations in this session</h3>
            <p style={{ fontSize: 13 }}>All matching examinations are selected initially. Check the department and year for each subject.</p>
            {sessionExams.map((exam) => {
              const key = scheduleKey(exam), filter = filters[key] || {};
              const included = includedKeys.includes(key);
              return <div key={key} style={{ border: "1px solid #dce8de", borderRadius: 10, padding: 12, marginBottom: 10 }}>
                <label style={{ display: "flex", gap: 8, alignItems: "center", cursor: "pointer" }}>
                  <input type="checkbox" checked={included} onChange={(e) => { setIncludedKeys((prev) => e.target.checked ? [...prev,key] : prev.filter((item) => item !== key)); clearPreview(); }} />
                  <strong>{exam.subject || exam.name} ({exam.subjectCode || "—"})</strong>
                </label>
                {included && <>
                  <label>Department</label>
                  <select value={filter.department || ""} onChange={(e) => changeFilter(key,"department",e.target.value)}>
                    <option value="">Select Department</option><option value="All">All Departments</option>
                    {departments.map((department) => <option key={department}>{department}</option>)}
                  </select>
                  <label>Class / Year</label>
                  <select value={filter.year || ""} onChange={(e) => changeFilter(key,"year",e.target.value)}>
                    <option value="">Select Year</option><option value="All">All Years</option>
                    {years.map((year) => <option key={year}>{year}</option>)}
                  </select>
                  <p style={{ fontSize: 13, color: "#166534" }}>Eligible students: {filter.department && filter.year ? countExam(exam) : "Select filters"}</p>
                </>}
              </div>;
            })}
          </div>}

          {/* Select Classroom */}
          <div style={{ marginBottom: "18px" }}>
            <label>Select Target Classroom / Hall</label>
            <select
              value={selectedRoom}
              onChange={(e) => { setSelectedRoom(e.target.value); clearPreview(); }}
            >
              <option value="All">All Active Configured Halls ({rooms.filter(r => r.isActive !== false).length})</option>
              {rooms.filter((r) => r.isActive !== false).map((room, idx) => (
                <option key={idx} value={room.roomNumber}>
                  Room {room.roomNumber} (Capacity: {room.capacity} seats)
                </option>
              ))}
            </select>
          </div>

          <div style={{ background: "#ecfdf5", border: "1px solid #bbf7d0", borderRadius: 10, padding: 12, marginBottom: 16, color: "#166534" }}>
            <strong>Combined candidates: {eligibleCount} · {includedExams.length} examinations</strong>
          </div>

          {/* Arrangement Rules with Animated Toggle Switches */}
          <div style={{ marginTop: "24px", paddingTop: "20px", borderTop: "1px solid #DDEFE2" }}>
            <h3 style={{ fontSize: "16px", fontFamily: "Poppins, sans-serif", fontWeight: 700, marginBottom: "16px", color: "#166534" }}>
              Algorithmic Spacing Rules
            </h3>

            <div style={{ display: "flex", flexDirection: "column", gap: "14px" }}>
              <label style={{ display: "flex", alignItems: "center", justifyContent: "space-between", cursor: "pointer" }}>
                <span style={{ fontSize: "14px", fontWeight: 500 }}>Randomized Roll Shuffling</span>
                <span className="toggle-switch">
                  <input
                    type="checkbox"
                    checked={shuffle}
                    onChange={(e) => { setShuffle(e.target.checked); clearPreview(); }}
                  />
                  <span className="toggle-slider" />
                </span>
              </label>

              <label style={{ display: "flex", alignItems: "center", justifyContent: "space-between", cursor: "pointer" }}>
                <span style={{ fontSize: "14px", fontWeight: 500 }}>Separate Horizontal Department Neighbors</span>
                <span className="toggle-switch">
                  <input
                    type="checkbox"
                    checked={separateHorizontal}
                    onChange={(e) => { setSeparateHorizontal(e.target.checked); clearPreview(); }}
                  />
                  <span className="toggle-slider" />
                </span>
              </label>

              <label style={{ display: "flex", alignItems: "center", justifyContent: "space-between", cursor: "pointer" }}>
                <span style={{ fontSize: "14px", fontWeight: 500 }}>Separate Vertical Row Alignment</span>
                <span className="toggle-switch">
                  <input
                    type="checkbox"
                    checked={separateVertical}
                    onChange={(e) => { setSeparateVertical(e.target.checked); clearPreview(); }}
                  />
                  <span className="toggle-slider" />
                </span>
              </label>

              <label style={{ display: "flex", alignItems: "center", justifyContent: "space-between", cursor: "pointer" }}>
                <span style={{ fontSize: "14px", fontWeight: 500 }}>Block Diagonal Same-Dept Seating</span>
                <span className="toggle-switch">
                  <input
                    type="checkbox"
                    checked={blockDiagonal}
                    onChange={(e) => { setBlockDiagonal(e.target.checked); clearPreview(); }}
                  />
                  <span className="toggle-slider" />
                </span>
              </label>
            </div>
          </div>

          {/* Action CTA Button */}
          <div style={{ marginTop: "28px" }}>
            <button
              onClick={generateSeating}
              className="save-btn"
              style={{
                width: "100%",
                height: "50px",
                fontSize: "15px",
                borderRadius: "14px"
              }}
            >
              <Sparkles size={18} /> GENERATE SEATING ARRANGEMENT
            </button>
          </div>
        </div>

        {/* Right Side: Live Preview Illustration Card */}
        <div className="form-card" style={{ marginTop: 0, width: "100%", maxWidth: "100%", background: "linear-gradient(135deg, #F8FBF9 0%, #EAF4EC 100%)", borderColor: "#DDEFE2" }}>
          <div className="form-card-header">
            <Sparkles size={22} color="#166534" />
            <h2>Live Matrix Preview</h2>
          </div>

          <div style={{ padding: "16px", background: "#FFFFFF", borderRadius: "18px", border: "1px solid #DDEFE2", marginBottom: "20px" }}>
            <div style={{ display: "flex", alignItems: "center", gap: "12px", marginBottom: "12px" }}>
              <div style={{ width: "40px", height: "40px", borderRadius: "50%", background: "#EAF6ED", color: "#166534", display: "flex", alignItems: "center", justifyContent: "center" }}>
                <School size={20} />
              </div>
              <div>
                <strong style={{ fontSize: "15px", display: "block" }}>Active Examination Venues</strong>
                <span style={{ fontSize: "13px", color: "#6B7280" }}>{rooms.filter(r => r.isActive !== false).length} Configured Halls Ready</span>
              </div>
            </div>

            <div style={{ display: "flex", alignItems: "center", gap: "12px" }}>
              <div style={{ width: "40px", height: "40px", borderRadius: "50%", background: "#EAF6ED", color: "#166534", display: "flex", alignItems: "center", justifyContent: "center" }}>
                <Users size={20} />
              </div>
              <div>
                <strong style={{ fontSize: "15px", display: "block" }}>Student Pool Available</strong>
                <span style={{ fontSize: "13px", color: "#6B7280" }}>{eligibleCount} Eligible Candidates</span>
              </div>
            </div>
          </div>

          <div style={{ padding: "20px", background: "#0F3D21", color: "#FFFFFF", borderRadius: "18px" }}>
            <h4 style={{ color: "#FFFFFF", fontSize: "15px", marginBottom: "10px", display: "flex", alignItems: "center", gap: "8px" }}>
              <ShieldCheck size={18} color="#22C55E" /> Automated Anti-Cheating System
            </h4>
            <p style={{ fontSize: "13px", color: "rgba(255,255,255,0.8)", margin: 0, lineHeight: 1.5 }}>
              The engine mixes department and year groups across available halls and minimizes enabled same-department neighbor conflicts. Any remaining conflicts are reported.
            </p>
          </div>
        </div>
      </div>

      {/* Status Alert */}
      {statusMessage && (
        <div
          style={{
            margin: "24px 0",
            padding: "16px 20px",
            borderRadius: "16px",
            textAlign: "center",
            fontWeight: "700",
            backgroundColor: statusMessage.includes("❌") ? "#FEF2F2" : "#F0FDF4",
            color: statusMessage.includes("❌") ? "#DC2626" : "#166534",
            border: statusMessage.includes("❌") ? "1px solid #FECACA" : "1px solid #DDEFE2",
            boxShadow: "0 4px 12px rgba(0,0,0,0.03)"
          }}
        >
          {statusMessage}
        </div>
      )}

      {/* Seating Layout Display */}
      {generatedLayout && (
        <div style={{ marginTop: "36px" }}>
          <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: "20px" }}>
            <h2>Seating Arrangement Plan</h2>
            <div style={{ display: "flex", gap: 10, flexWrap: "wrap" }}>
            <button className="save-btn" onClick={publishSeating} disabled={!!generation?.unallocated}>
              <CheckCircle2 size={16} /> PUBLISH SEATING
            </button>
            <button
              onClick={handlePrint}
              className="save-btn"
              style={{
                height: "44px",
                padding: "0 20px",
                fontSize: "14px"
              }}
            >
              <Printer size={16} /> Print / Save PDF Plan
            </button>
            </div>
          </div>

          <p style={{ marginBottom: 16, color: "#166534" }}>
            {generatedExams[0]?.date} · {generatedExams[0]?.startTime} – {generatedExams[0]?.endTime} · {generatedExams.length} examinations
          </p>
          <div className="form-card" style={{ maxWidth: "100%", width: "100%", boxSizing: "border-box", marginBottom: 24 }}>
            <h2>Examination Hall Allocation</h2>
            <p>Hall-wise register numbers grouped by revision, programme and year.</p>
            {hallReport(generatedLayout).map((hall) => <div key={hall.room} style={{ marginBottom: 18 }}>
              <h3>Hall: {hall.room} — {hall.allocated} / {hall.capacity} seats</h3>
              <div className="table-container" style={{ overflowX: "auto" }}>
                <table className="enterprise-table"><thead><tr><th>Scheme</th><th>Programme</th><th>Year</th><th>Register Numbers</th><th>Count</th></tr></thead>
                  <tbody>{hall.groups.map((group,index) => <tr key={index}><td>{group.revision}</td><td>{group.department}</td><td>{group.year}</td><td style={{ overflowWrap: "anywhere" }}>{group.prns.join(", ")}</td><td>{group.prns.length}</td></tr>)}</tbody>
                </table>
              </div>
            </div>)}
          </div>
          {/* Seat Status Legend Chips */}
          <div className="seat-legend" style={{ background: "#FFFFFF", padding: "16px 24px", borderRadius: "20px", border: "1px solid #DDEFE2", boxShadow: "0 2px 8px rgba(0,0,0,0.03)" }}>
            <span><span className="legend-box assigned" /> <span className="legend-label">Assigned Candidate (#166534)</span></span>
            <span><span className="legend-box available" /> <span className="legend-label">Available (#22C55E)</span></span>
            <span><span className="legend-box reserved" /> <span className="legend-label">Reserved (#F59E0B)</span></span>
            <span><span className="legend-box blocked" /> <span className="legend-label">Blocked (#DC2626)</span></span>
            <span><span className="legend-box empty" /> <span className="legend-label">Empty Seat (#E5E7EB)</span></span>
          </div>

          {generatedLayout.map((roomData, roomIdx) => (
            <div
              key={roomIdx}
              className="form-card"
              style={{ marginBottom: "32px", maxWidth: "100%", width: "100%", backgroundColor: "#fff", border: "1px solid #DDEFE2" }}
            >
              {/* Visual Teacher / Invigilator Desk Banner */}
              <div className="teacher-desk">
                👨‍🏫 TEACHER / INVIGILATOR DESK (FRONT OF HALL {roomData.roomNumber})
              </div>

              <h3 style={{ borderBottom: "2px solid #166534", paddingBottom: "12px", color: "#166534", marginBottom: "20px" }}>
                Classroom: {roomData.roomNumber} (Total Capacity: {roomData.capacity} Seats)
              </h3>

              <div style={{ display: "flex", flexDirection: "column", gap: "16px" }}>
                {roomData.grid.map((row, rIdx) => (
                  <div
                    key={rIdx}
                    style={{
                      display: "flex",
                      alignItems: "center",
                      justifyContent: "space-between",
                      background: "#F8FBF9",
                      padding: "16px",
                      borderRadius: "18px",
                      border: "1px solid #EAF4EC"
                    }}
                  >
                    <span style={{ fontWeight: "700", color: "#166534", fontSize: "14px", width: "70px", flexShrink: 0 }}>Row {rIdx + 1}</span>
                    <div style={{ display: "flex", gap: "20px", flexWrap: "wrap", flexGrow: 1, justifyContent: "center" }}>
                      {row.map((bench, bIdx) => (
                        <div
                          key={bIdx}
                          style={{
                            border: "1px solid #DDEFE2",
                            padding: "10px 14px",
                            borderRadius: "16px",
                            background: "#FFFFFF",
                            boxShadow: "0 2px 6px rgba(22,101,52,0.04)"
                          }}
                        >
                          <strong style={{ color: "#166534", fontSize: "13px", display: "block", marginBottom: "8px" }}>Bench {columnLabel(bIdx)}{rIdx + 1}:</strong>
                          <div style={{ display: "flex", gap: "10px" }}>
                            {bench.map((seat, sIdx) => {
                              const isAssigned = Boolean(seat);
                              const label = seatLabel(rIdx, row, bIdx, sIdx);
                              return (
                                <div
                                  key={sIdx}
                                  className={`seat-matrix-card ${isAssigned ? "assigned" : "empty"}`}
                                  title={seat ? `${label} | ${seat.name} | PRN: ${seat.prn} | Dept: ${seat.department}` : `${label} | Empty Seat`}
                                >
                                  <strong style={{ fontSize: "14px", lineHeight: 1.1 }}>{label}</strong>
                                  {seat ? (
                                    <>
                                      <strong style={{ fontSize: "12px", display: "block", overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap", maxWidth: "90px" }}>
                                        {seat.name}
                                      </strong>
                                      <small style={{ fontSize: "10px", opacity: 0.9 }}>{seat.prn}</small>
                                      <small style={{fontSize: 9, maxWidth: 92, overflow: "hidden", whiteSpace: "nowrap"}}>{seat.department} · {seat.year}</small>
                                    </>
                                  ) : (
                                    <span style={{ fontSize: "11px", fontWeight: "600" }}>EMPTY</span>
                                  )}
                                </div>
                              );
                            })}
                          </div>
                        </div>
                      ))}
                    </div>
                  </div>
                ))}
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}

export default Seating;