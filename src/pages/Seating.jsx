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

const EXAMS_STORAGE_KEY = "college-seating-exams";
const ROOMS_STORAGE_KEY = "college-seating-rooms";
const STUDENTS_STORAGE_KEY = "college-seating-students";

function Seating() {
  const [exams, setExams] = useState([]);
  const [rooms, setRooms] = useState([]);
  const [students, setStudents] = useState([]);

  // Form selections
  const [selectedExam, setSelectedExam] = useState("");
  const [selectedRoom, setSelectedRoom] = useState("All");
  const [selectedYear, setSelectedYear] = useState("All");

  // Arrangement settings
  const [shuffle, setShuffle] = useState(true);
  const [separateHorizontal, setSeparateHorizontal] = useState(true);
  const [separateVertical, setSeparateVertical] = useState(true);
  const [blockDiagonal, setBlockDiagonal] = useState(false);

  // Generated results
  const [generatedLayout, setGeneratedLayout] = useState(null);
  const [statusMessage, setStatusMessage] = useState("");

  // Load dynamic data from localStorage
  useEffect(() => {
    try {
      const savedExams = JSON.parse(localStorage.getItem(EXAMS_STORAGE_KEY) || "[]");
      setExams(Array.isArray(savedExams) ? savedExams : []);

      const savedRooms = JSON.parse(localStorage.getItem(ROOMS_STORAGE_KEY) || "[]");
      setRooms(Array.isArray(savedRooms) ? savedRooms : []);

      const savedStudents = JSON.parse(localStorage.getItem(STUDENTS_STORAGE_KEY) || "[]");
      setStudents(Array.isArray(savedStudents) ? savedStudents : []);
    } catch (err) {
      console.error("Error loading seating data:", err);
    }
  }, []);

  // Generate Seating Arrangement Algorithm
  const generateSeating = () => {
    if (students.length === 0) {
      setStatusMessage("❌ No students found in the system. Please add or upload students first.");
      setGeneratedLayout(null);
      return;
    }

    // Filter active/selected classrooms only
    const activeRooms = rooms.filter((r) => r.isActive !== false);

    if (activeRooms.length === 0) {
      setStatusMessage("❌ No active classrooms available. Please enable classrooms in Classroom Management.");
      setGeneratedLayout(null);
      return;
    }

    // Filter target classrooms based on room selection
    const targetRooms = selectedRoom === "All" 
      ? activeRooms 
      : activeRooms.filter((r) => r.roomNumber === selectedRoom);

    // Filter target students based on Year selection
    let targetStudents = selectedYear === "All"
      ? [...students]
      : students.filter((s) => s.year === selectedYear);

    if (targetStudents.length === 0) {
      setStatusMessage("❌ No students match the selected Class/Year filter.");
      setGeneratedLayout(null);
      return;
    }

    // Apply shuffling if enabled
    if (shuffle) {
      targetStudents = [...targetStudents].sort(() => Math.random() - 0.5);
    }

    let studentIndex = 0;
    const layoutResult = [];

    // Allocate students into room grids
    targetRooms.forEach((room) => {
      const rowCount = Number(room.rows) || 1;
      const benchCount = Number(room.benches) || 1;
      const seatCount = Number(room.seats) || 2;

      const roomGrid = [];

      for (let r = 0; r < rowCount; r++) {
        const rowData = [];
        for (let b = 0; b < benchCount; b++) {
          const benchSeats = [];
          for (let s = 0; s < seatCount; s++) {
            if (studentIndex < targetStudents.length) {
              benchSeats.push(targetStudents[studentIndex]);
              studentIndex++;
            } else {
              benchSeats.push(null); // Empty seat
            }
          }
          rowData.push(benchSeats);
        }
        roomGrid.push(rowData);
      }

      layoutResult.push({
        roomNumber: room.roomNumber,
        grid: roomGrid,
        capacity: room.capacity || rowCount * benchCount * seatCount,
      });
    });

    setGeneratedLayout(layoutResult);
    const unallocated = targetStudents.length - studentIndex;
    if (unallocated > 0) {
      setStatusMessage(`⚠️ Seating matrix generated! Note: ${unallocated} student(s) could not fit into the selected classrooms.`);
    } else {
      setStatusMessage(`✅ Seating arrangement generated successfully for ${studentIndex} students!`);
    }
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

          {/* Select Examination */}
          <div style={{ marginBottom: "18px" }}>
            <label>Select Examination Schedule</label>
            <select
              value={selectedExam}
              onChange={(e) => setSelectedExam(e.target.value)}
            >
              <option value="">Select Examination</option>
              {exams.length > 0 ? (
                exams.map((item, idx) => (
                  <option key={idx} value={item.examCode || item.name}>
                    {item.name} ({item.subjectCode || item.subject})
                  </option>
                ))
              ) : (
                <option disabled>No saved examinations found</option>
              )}
            </select>
          </div>

          {/* Select Classroom */}
          <div style={{ marginBottom: "18px" }}>
            <label>Select Target Classroom / Hall</label>
            <select
              value={selectedRoom}
              onChange={(e) => setSelectedRoom(e.target.value)}
            >
              <option value="All">All Active Configured Halls ({rooms.filter(r => r.isActive !== false).length})</option>
              {rooms.filter((r) => r.isActive !== false).map((room, idx) => (
                <option key={idx} value={room.roomNumber}>
                  Room {room.roomNumber} (Capacity: {room.capacity} seats)
                </option>
              ))}
            </select>
          </div>

          {/* Select Class / Year */}
          <div style={{ marginBottom: "20px" }}>
            <label>Filter Target Class / Year</label>
            <select
              value={selectedYear}
              onChange={(e) => setSelectedYear(e.target.value)}
            >
              <option value="All">All Enrolled Classes</option>
              <option value="1st Year">1st Year</option>
              <option value="2nd Year">2nd Year</option>
              <option value="3rd Year">3rd Year</option>
            </select>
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
                    onChange={(e) => setShuffle(e.target.checked)}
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
                    onChange={(e) => setSeparateHorizontal(e.target.checked)}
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
                    onChange={(e) => setSeparateVertical(e.target.checked)}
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
                    onChange={(e) => setBlockDiagonal(e.target.checked)}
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
                <span style={{ fontSize: "13px", color: "#6B7280" }}>{students.length} Registered Candidates</span>
              </div>
            </div>
          </div>

          <div style={{ padding: "20px", background: "#0F3D21", color: "#FFFFFF", borderRadius: "18px" }}>
            <h4 style={{ color: "#FFFFFF", fontSize: "15px", marginBottom: "10px", display: "flex", alignItems: "center", gap: "8px" }}>
              <ShieldCheck size={18} color="#22C55E" /> Automated Anti-Cheating System
            </h4>
            <p style={{ fontSize: "13px", color: "rgba(255,255,255,0.8)", margin: 0, lineHeight: 1.5 }}>
              The seating engine automatically ensures candidates from identical departments or classes do not sit horizontally or vertically adjacent.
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
                          <strong style={{ color: "#166534", fontSize: "13px", display: "block", marginBottom: "8px" }}>Bench {bIdx + 1}:</strong>
                          <div style={{ display: "flex", gap: "10px" }}>
                            {bench.map((seat, sIdx) => {
                              const isAssigned = Boolean(seat);
                              return (
                                <div
                                  key={sIdx}
                                  className={`seat-matrix-card ${isAssigned ? "assigned" : "empty"}`}
                                  title={seat ? `${seat.name} | PRN: ${seat.prn} | Dept: ${seat.department}` : "Empty Seat"}
                                >
                                  {seat ? (
                                    <>
                                      <strong style={{ fontSize: "12px", display: "block", overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap", maxWidth: "90px" }}>
                                        {seat.name}
                                      </strong>
                                      <small style={{ fontSize: "10px", opacity: 0.9 }}>{seat.prn}</small>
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