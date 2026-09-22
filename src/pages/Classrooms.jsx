import { useEffect, useState } from "react";
import {
  School,
  Plus,
  RotateCcw,
  Edit3,
  Trash2,
  CheckCircle2,
  Layers
} from "lucide-react";

const STORAGE_KEY = "college-seating-rooms";

// Default pre-configured halls from the seating matrix (all enabled by default)
const DEFAULT_CLASSROOMS = [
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

function Classrooms() {
  const [rooms, setRooms] = useState(() => {
    try {
      const saved = JSON.parse(localStorage.getItem(STORAGE_KEY) || "null");
      return Array.isArray(saved) && saved.length > 0 ? saved : DEFAULT_CLASSROOMS;
    } catch {
      return DEFAULT_CLASSROOMS;
    }
  });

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

    const capacity = Number(rows) * Number(benches) * Number(seats);

    const newRoom = {
      roomNumber: roomNumber.trim(),
      rows,
      benches,
      seats,
      capacity,
      isActive,
    };

    if (editIndex !== null) {
      const updatedRooms = [...rooms];
      updatedRooms[editIndex] = newRoom;
      setRooms(updatedRooms);
      setEditIndex(null);
    } else {
      setRooms([...rooms, newRoom]);
    }

    resetForm();
  };

  const startEdit = (index) => {
    const room = rooms[index];
    setRoomNumber(room.roomNumber);
    setRows(room.rows);
    setBenches(room.benches);
    setSeats(room.seats);
    setIsActive(room.isActive !== undefined ? room.isActive : true);
    setEditIndex(index);
    window.scrollTo({ top: 0, behavior: "smooth" });
  };

  const cancelEdit = () => {
    setEditIndex(null);
    resetForm();
  };

  const resetForm = () => {
    setRoomNumber("");
    setRows("");
    setBenches("");
    setSeats("");
    setIsActive(true);
  };

  const toggleRoomStatus = (index) => {
    const updated = [...rooms];
    updated[index].isActive = !updated[index].isActive;
    setRooms(updated);
  };

  const deleteRoom = (index) => {
    if (window.confirm("Are you sure you want to delete this classroom?")) {
      const updated = rooms.filter((_, i) => i !== index);
      setRooms(updated);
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

  return (
    <div>
      <div className="page-header-block">
        <h1 className="page-header-title">Classroom & Hall Configuration</h1>
        <p className="page-header-subtitle">Configure examination halls, row/bench dimensions, and toggle active exam venues</p>
        <div className="title-accent-bar" />
      </div>

      <div className="student-summary" style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: "24px" }}>
        <div>
          <span>Active Venues: <strong>{activeRoomsCount} / {rooms.length}</strong></span>
          <span style={{ marginLeft: "24px" }}>Total Capacity: <strong>{activeCapacity} Seats</strong></span>
        </div>
        <button type="button" className="clear-btn" onClick={resetToDefaultRooms}>
          <RotateCcw size={15} /> Restore Default Halls
        </button>
      </div>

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
            {editIndex !== null && (
              <button type="button" className="clear-btn" onClick={cancelEdit}>
                CANCEL
              </button>
            )}
          </div>
        </form>
      </div>

      {rooms.length > 0 && (
        <div className="form-card" style={{ marginTop: "32px" }}>
          <div className="form-card-header">
            <Layers size={22} color="#166534" />
            <h2>Available Classrooms & Halls ({rooms.length})</h2>
          </div>

          {rooms.map((room, index) => {
            const roomActive = room.isActive !== false;
            return (
              <div
                className="enterprise-room-card"
                key={index}
                style={{ opacity: roomActive ? 1 : 0.65 }}
              >
                <div>
                  <div style={{ display: "flex", alignItems: "center", gap: "12px" }}>
                    <strong style={{ fontSize: "1.15rem", fontFamily: "Poppins, sans-serif" }}>{room.roomNumber}</strong>
                    <span className={`status-badge-pill ${roomActive ? "active" : "inactive"}`}>
                      <span style={{ width: "6px", height: "6px", borderRadius: "50%", background: roomActive ? "#16A34A" : "#DC2626" }} />
                      {roomActive ? "ACTIVE FOR EXAM" : "DESELECTED"}
                    </span>
                  </div>
                  <p style={{ margin: "6px 0", color: "#6B7280", fontSize: "13.5px" }}>
                    {room.rows} Rows • {room.benches} Benches/Row • {room.seats} Seats/Bench
                  </p>
                  <p style={{ margin: 0, fontWeight: "700", color: "#166534", fontSize: "14px" }}>
                    Capacity: {room.capacity} Seats
                  </p>
                </div>

                <div className="student-actions" style={{ display: "flex", gap: "10px", alignItems: "center" }}>
                  <button
                    type="button"
                    className="clear-btn"
                    style={{ height: "38px", padding: "0 14px", fontSize: "13px" }}
                    onClick={() => toggleRoomStatus(index)}
                  >
                    {roomActive ? "Deselect" : "Select"}
                  </button>

                  <button className="edit-btn" onClick={() => startEdit(index)}>
                    <Edit3 size={14} /> EDIT
                  </button>

                  <button className="delete-btn" onClick={() => deleteRoom(index)}>
                    <Trash2 size={14} /> DELETE
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}

export default Classrooms;