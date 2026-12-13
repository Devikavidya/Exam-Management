import { useEffect, useState } from "react";
import * as pdfjsLib from "pdfjs-dist";
import { makeRoom, parseClassroomCSV, parseClassroomPDF, pdfTextLines } from "../utils/classroomImport";
import {
  School,
  Plus,
  RotateCcw,
  Edit3,
  Trash2,
  CheckCircle2,
  Layers,
  Search,
  ArrowLeft,
  Eye,
  FileUp
} from "lucide-react";

pdfjsLib.GlobalWorkerOptions.workerSrc = `//cdnjs.cloudflare.com/ajax/libs/pdf.js/${pdfjsLib.version}/pdf.worker.min.js`;

const STORAGE_KEY = "college-seating-rooms";

// Default pre-configured halls from the seating matrix (all enabled by default)
export const DEFAULT_CLASSROOMS = [
  { roomNumber: "101", rows: "6", benches: "2", seats: "2", capacity: 24, isActive: true },
  { roomNumber: "102", rows: "6", benches: "2", seats: "2", capacity: 24, isActive: true },
  { roomNumber: "108", rows: "7", benches: "2", seats: "2", capacity: 28, isActive: true },
  { roomNumber: "205", rows: "7", benches: "2", seats: "2", capacity: 28, isActive: true },
  { roomNumber: "206", rows: "7", benches: "2", seats: "2", capacity: 28, isActive: true },
  { roomNumber: "L1", rows: "6", benches: "2", seats: "2", capacity: 24, isActive: true },
  { roomNumber: "L2", rows: "6", benches: "2", seats: "2", capacity: 24, isActive: true },
  { roomNumber: "L3", rows: "5", benches: "2", seats: "2", capacity: 20, isActive: true },
  { roomNumber: "L4", rows: "6", benches: "2", seats: "2", capacity: 24, isActive: true },
  { roomNumber: "L5", rows: "5", benches: "2", seats: "2", capacity: 20, isActive: true },
  { roomNumber: "L6", rows: "6", benches: "2", seats: "2", capacity: 24, isActive: true },
  { roomNumber: "MODEL CLASS", rows: "6", benches: "2", seats: "2", capacity: 24, isActive: true },
  { roomNumber: "CAD LAB - EEE", rows: "6", benches: "2", seats: "2", capacity: 24, isActive: true },
  { roomNumber: "CAD LAB - ME", rows: "6", benches: "2", seats: "2", capacity: 24, isActive: true },
  { roomNumber: "LIBRARY BLOCK - EEE LAB", rows: "6", benches: "2", seats: "2", capacity: 24, isActive: true },
  { roomNumber: "304", rows: "6", benches: "2", seats: "2", capacity: 24, isActive: true },
  { roomNumber: "310", rows: "6", benches: "2", seats: "2", capacity: 24, isActive: true },
  { roomNumber: "AUDITORIUM - TOP HALL", rows: "12", benches: "2", seats: "2", capacity: 48, isActive: true },
  { roomNumber: "HYDRAULICS LAB", rows: "5", benches: "2", seats: "2", capacity: 20, isActive: true },
  { roomNumber: "WORKSHOP", rows: "6", benches: "2", seats: "2", capacity: 24, isActive: true },
  { roomNumber: "Heat Engine", rows: "4", benches: "2", seats: "2", capacity: 16, isActive: true }
];

function Classrooms({ initialRoom = "" }) {
  const [rooms, setRooms] = useState(() => {
    try {
      const saved = JSON.parse(localStorage.getItem(STORAGE_KEY) || "null");
      return Array.isArray(saved) ? saved : DEFAULT_CLASSROOMS;
    } catch {
      return DEFAULT_CLASSROOMS;
    }
  });

  const initialIndex = initialRoom ? rooms.findIndex((room) => String(room.roomNumber).trim().toUpperCase() === String(initialRoom).trim().toUpperCase()) : -1;
  const [view, setView] = useState(initialIndex >= 0 ? "detail" : "directory");
  const [selectedIndex, setSelectedIndex] = useState(initialIndex >= 0 ? initialIndex : null);
  const [search, setSearch] = useState("");
  const [uploadStatus, setUploadStatus] = useState("");
  const [roomNumber, setRoomNumber] = useState("");
  const [rows, setRows] = useState("");
  const [benches, setBenches] = useState("");
  const [seats, setSeats] = useState("");
  const [isActive, setIsActive] = useState(true);
  const [editIndex, setEditIndex] = useState(null);

  useEffect(() => {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(rooms));
  }, [rooms]);

  const addClassroom = (e) => {
    e.preventDefault();

    const newRoom = makeRoom(roomNumber, rows, benches, seats, undefined, isActive);
    if (!newRoom) { alert("Enter a room name and valid positive whole-number dimensions."); return; }
    if (rooms.some((room, index) => index !== editIndex &&
      String(room.roomNumber).trim().toUpperCase() === newRoom.roomNumber.toUpperCase())) {
      alert("A classroom with this room number already exists.");
      return;
    }

    if (editIndex !== null) {
      const updatedRooms = [...rooms];
      updatedRooms[editIndex] = newRoom;
      setRooms(updatedRooms);
      setEditIndex(null);
    } else {
      setRooms([...rooms, newRoom]);
    }

    resetForm();
    setView("directory");
    setSelectedIndex(null);
  };

  const startEdit = (index) => {
    const room = rooms[index];
    setRoomNumber(room.roomNumber);
    setRows(room.rows);
    setBenches(room.benches);
    setSeats(room.seats);
    setIsActive(room.isActive !== undefined ? room.isActive : true);
    setEditIndex(index);
    setView("add");
    window.scrollTo({ top: 0, behavior: "smooth" });
  };

  const cancelEdit = () => {
    setEditIndex(null);
    resetForm();
    setView("directory");
    setSelectedIndex(null);
  };

  const resetForm = () => {
    setRoomNumber("");
    setRows("");
    setBenches("");
    setSeats("");
    setIsActive(true);
  };

  const toggleRoomStatus = (index) => {
    setRooms((prev) => prev.map((room, i) => i === index ? { ...room, isActive: room.isActive === false } : room));
  };

  const deleteRoom = (index) => {
    if (window.confirm("Are you sure you want to delete this classroom?")) {
      const updated = rooms.filter((_, i) => i !== index);
      setRooms(updated);
      setView("directory");
      setSelectedIndex(null);
      if (editIndex === index) {
        cancelEdit();
      }
    }
  };

  const resetToDefaultRooms = () => {
    if (window.confirm("Reset classroom list to default examination halls?")) {
      setRooms(DEFAULT_CLASSROOMS);
      cancelEdit();
    }
  };

  const activeRoomsCount = rooms.filter((r) => r.isActive !== false).length;
  const activeCapacity = rooms
    .filter((r) => r.isActive !== false)
    .reduce((sum, r) => sum + Number(r.capacity || 0), 0);

  const filteredRooms = rooms.map((room, index) => ({ room, index })).filter(({ room }) =>
    [room.roomNumber, room.capacity, room.rows, room.benches, room.seats, room.isActive === false ? "inactive deselected" : "active selected"]
      .some((value) => String(value ?? "").toLowerCase().includes(search.trim().toLowerCase())));
  const selectedRoom = selectedIndex !== null ? rooms[selectedIndex] : null;

  const openAdd = () => { resetForm(); setEditIndex(null); setSelectedIndex(null); setView("add"); };
  const openImport = () => { setUploadStatus(""); setView("import"); };

  const handleFileUpload = async (e) => {
    const file = e.target.files[0];
    if (!file) return;
    e.target.value = "";
    setUploadStatus("Reading classroom file...");
    try {
      let result;
      if (file.type === "application/pdf" || /\.pdf$/i.test(file.name)) {
        const pdf = await pdfjsLib.getDocument({ data: await file.arrayBuffer() }).promise;
        const lines = [];
        try {
          for (let i = 1; i <= pdf.numPages; i++) {
            const page = await pdf.getPage(i);
            lines.push(...pdfTextLines((await page.getTextContent()).items));
          }
        } finally { await pdf.destroy(); }
        result = parseClassroomPDF(lines);
      } else {
        result = parseClassroomCSV(await file.text());
      }
      if (!result.records.length) {
        setUploadStatus("No valid classrooms imported. The document must include Room Number, Rows, Benches per Row and Seats per Bench. Check that any stated capacity matches the dimensions.");
        return;
      }
      const known = new Set(rooms.map((room) => String(room.roomNumber).trim().toUpperCase()));
      const unique = result.records.filter((room) => {
        const id = room.roomNumber.trim().toUpperCase();
        if (known.has(id)) return false;
        known.add(id); return true;
      });
      setRooms((prev) => {
        const existing = new Set(prev.map((room) => String(room.roomNumber).trim().toUpperCase()));
        return [...prev, ...unique.filter((room) => !existing.has(room.roomNumber.trim().toUpperCase()))];
      });
      setUploadStatus("Successfully imported " + unique.length + " classrooms. Skipped " + (result.records.length - unique.length) + " duplicate room numbers and " + result.skipped + " invalid rows.");
    } catch (err) { console.error(err); setUploadStatus("Failed to read the file. Use a readable PDF or CSV."); }
  };

  return (
    <div>
      <div className="page-header-block">
        <h1 className="page-header-title">Classroom & Hall Configuration</h1>
        <p className="page-header-subtitle">Manage examination halls and their seating capacity</p>
        <div className="title-accent-bar" />
      </div>
      {view !== "directory" && <button className="back-btn" onClick={cancelEdit} style={{ marginBottom: 16 }}><ArrowLeft size={16} /> Back to Classroom Directory</button>}

      {view === "directory" && (
        <div className="form-card" style={{ maxWidth: "100%", width: "100%", boxSizing: "border-box" }}>
          <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", flexWrap: "wrap", gap: 12, marginBottom: 20 }}>
            <div>
              <div className="form-card-header" style={{ marginBottom: 8 }}><School size={22} color="#166534" /><h2>Classroom Directory</h2></div>
              <p>Active Venues: <strong>{activeRoomsCount} / {rooms.length}</strong> · Capacity: <strong>{activeCapacity} seats</strong></p>
            </div>
            <div style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>
              <button className="save-btn" onClick={openAdd}><Plus size={18} /> ADD CLASSROOM</button>
              <button className="clear-btn" onClick={openImport}><FileUp size={18} /> CHOOSE</button>
              <button className="clear-btn" onClick={resetToDefaultRooms}><RotateCcw size={15} /> Restore Default Halls</button>
            </div>
          </div>
          <label htmlFor="room-search">Search Classrooms</label>
          <div style={{ display: "flex", gap: 10, alignItems: "center", marginBottom: 16 }}>
            <Search size={20} color="#166534" />
            <input id="room-search" type="text" value={search} onChange={(e) => setSearch(e.target.value)} placeholder="Search room number, capacity or status" style={{ flex: 1, minWidth: 0, margin: 0 }} />
            {search && <button className="clear-btn" onClick={() => setSearch("")}>CLEAR</button>}
          </div>
          <p style={{ fontSize: 13, color: "#64748b" }}>Showing {filteredRooms.length} of {rooms.length} classrooms</p>
          <div className="table-container" style={{ overflowX: "auto" }}>
            <table className="enterprise-table" style={{ minWidth: 760 }}>
              <thead><tr><th>Room / Hall</th><th>Capacity</th><th>Status</th><th>Actions</th></tr></thead>
              <tbody>
                {filteredRooms.map(({ room, index }) => (
                  <tr key={index}>
                    <td><strong>{room.roomNumber}</strong></td><td>{room.capacity} seats</td>
                    <td><span className={`status-badge-pill ${room.isActive === false ? "inactive" : "active"}`}>{room.isActive === false ? "Inactive" : "Active"}</span></td>
                    <td><div style={{ display: "flex", flexWrap: "wrap", alignItems: "center", gap: 8 }}>
                      <button className="save-btn" onClick={() => { setSelectedIndex(index); setView("detail"); }}><Eye size={14} /> OPEN</button>
                      <button className="edit-btn" onClick={() => startEdit(index)}><Edit3 size={14} /> EDIT</button>
                      <button className="delete-btn" onClick={() => deleteRoom(index)}><Trash2 size={14} /> DELETE</button>
                      <button className="clear-btn" onClick={() => toggleRoomStatus(index)}>{room.isActive === false ? "SELECT" : "DESELECT"}</button>
                    </div></td>
                  </tr>
                ))}
                {filteredRooms.length === 0 && <tr><td colSpan={4} style={{ textAlign: "center", padding: 22 }}>{rooms.length ? "No matching classrooms found." : "No classrooms added yet."}</td></tr>}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {view === "detail" && selectedRoom && (
        <div className="form-card">
          <div className="form-card-header"><School size={24} color="#166534" /><h2>Classroom Details</h2></div>
          <table className="enterprise-table"><tbody>
            <tr><th>Room Number / Hall</th><td>{selectedRoom.roomNumber}</td></tr>
            <tr><th>Rows</th><td>{selectedRoom.rows}</td></tr>
            <tr><th>Benches per Row</th><td>{selectedRoom.benches}</td></tr>
            <tr><th>Seats per Bench</th><td>{selectedRoom.seats}</td></tr>
            <tr><th>Capacity</th><td>{selectedRoom.capacity} seats</td></tr>
            <tr><th>Status</th><td>{selectedRoom.isActive === false ? "Inactive" : "Active"}</td></tr>
          </tbody></table>
          <div style={{ display: "flex", gap: 10, flexWrap: "wrap", marginTop: 20 }}>
            <button className="edit-btn" onClick={() => startEdit(selectedIndex)}><Edit3 size={14} /> EDIT</button>
            <button className="delete-btn" onClick={() => deleteRoom(selectedIndex)}><Trash2 size={14} /> DELETE</button>
            <button className="clear-btn" onClick={() => toggleRoomStatus(selectedIndex)}>{selectedRoom.isActive === false ? "SELECT" : "DESELECT"}</button>
          </div>
        </div>
      )}

      {view === "import" && <div className="form-card drag-drop-card">
        <div className="upload-icon-box"><FileUp size={28} /></div>
        <h2>Choose Classroom List (PDF / CSV File)</h2>
        <p>Room details and capacity are automatically read from the uploaded file.</p>
        <p style={{ color: "#166534", fontSize: 13, marginBottom: 18 }}>Required columns: Room Number, Rows, Benches per Row, Seats per Bench. Capacity may be included and will be checked.</p>
        <input type="file" accept=".pdf,.csv,.txt" id="classroom-file-input" onChange={handleFileUpload} style={{ display: "none" }} />
        <label htmlFor="classroom-file-input" className="save-btn" style={{ display: "inline-flex", margin: "0 auto", cursor: "pointer" }}><FileUp size={18} /> CHOOSE CLASSROOM FILE</label>
        {uploadStatus && <p role="status" style={{ marginTop: 16, fontWeight: 600, color: uploadStatus.includes("Successfully") ? "#166534" : "#526359" }}>{uploadStatus}</p>}
        <button className="clear-btn" onClick={cancelEdit} style={{ marginTop: 18 }}>BACK TO CLASSROOMS</button>
      </div>}

      {view === "add" && (
      <div className="form-card">
        <div className="form-card-header">
          <School size={22} color="#166534" />
          <h2>{editIndex !== null ? "Edit Classroom Details" : "Add Classroom / Examination Hall"}</h2>
        </div>

        <form onSubmit={addClassroom}>
          <label>Room Number / Hall Designation</label>
          <input
            type="text"
            placeholder="Example: Room 101 or AUDITORIUM - TOP HALL"
            value={roomNumber}
            onChange={(e) => setRoomNumber(e.target.value)}
            required
          />

          <div className="classroom-grid">
            <div>
              <label>Number of Rows</label>
              <input
                type="number"
                placeholder="Example: 5"
                value={rows}
                onChange={(e) => setRows(e.target.value)}
                min="1"
                required
              />
            </div>

            <div>
              <label>Benches per Row</label>
              <input
                type="number"
                placeholder="Example: 6"
                value={benches}
                onChange={(e) => setBenches(e.target.value)}
                min="1"
                required
              />
            </div>

            <div>
              <label>Seats per Bench</label>
              <input
                type="number"
                placeholder="Example: 2"
                value={seats}
                onChange={(e) => setSeats(e.target.value)}
                min="1"
                required
              />
            </div>
          </div>

          <div style={{ marginTop: "20px" }}>
            <label className="toggle-row" style={{ display: "flex", alignItems: "center", gap: "12px", cursor: "pointer" }}>
              <span className="toggle-switch">
                <input
                  type="checkbox"
                  checked={isActive}
                  onChange={(e) => setIsActive(e.target.checked)}
                />
                <span className="toggle-slider" />
              </span>
              <span><strong>Enable this room for upcoming examination seating matrix</strong></span>
            </label>
          </div>

          {rows && benches && seats && (
            <div className="capacity-preview" style={{ marginTop: "18px" }}>
              Calculated Venue Capacity: <strong>{Number(rows) * Number(benches) * Number(seats)} Seats</strong>
            </div>
          )}

          <div style={{ display: "flex", gap: "12px", marginTop: "24px" }}>
            <button className="save-btn" type="submit">
              <CheckCircle2 size={18} />
              {editIndex !== null ? "UPDATE CLASSROOM" : "ADD CLASSROOM"}
            </button>
            <button type="button" className="clear-btn" onClick={cancelEdit}>CANCEL</button>
          </div>
        </form>
      </div>

      )}

    </div>
  );
}

export default Classrooms;
