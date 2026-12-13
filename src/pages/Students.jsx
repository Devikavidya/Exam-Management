import { useEffect, useState } from "react";
import * as pdfjsLib from "pdfjs-dist";
import { getStudentAllocations, columnLabel, seatLabel } from "../utils/studentSeating";
import { parseCSV, parsePDFLines, pdfTextLines } from "../utils/studentImport";
import {
  Users,
  UserPlus,
  FileUp,
  Edit3,
  Trash2,
  Trash,
  CheckCircle2,
  UserCheck,
  Search,
  ArrowLeft,
  Eye
} from "lucide-react";

// Set worker source for PDF.js parsing
pdfjsLib.GlobalWorkerOptions.workerSrc = `//cdnjs.cloudflare.com/ajax/libs/pdf.js/${pdfjsLib.version}/pdf.worker.min.js`;

const STORAGE_KEY = "college-seating-students";

function Students({ initialPRN = "" }) {
  const [students, setStudents] = useState(() => {
    try {
      const saved = JSON.parse(localStorage.getItem(STORAGE_KEY) || "[]");
      return Array.isArray(saved) ? saved : [];
    } catch {
      return [];
    }
  });

  const initialIndex = initialPRN ? students.findIndex((student) => String(student.prn).trim().toUpperCase() === String(initialPRN).trim().toUpperCase()) : -1;
  const [view, setView] = useState(initialIndex >= 0 ? "detail" : "directory");
  const [selectedIndex, setSelectedIndex] = useState(initialIndex >= 0 ? initialIndex : null);
  const [search, setSearch] = useState("");
  const [prn, setPrn] = useState("");
  const [name, setName] = useState("");
  const [department, setDepartment] = useState("");
  const [year, setYear] = useState("");
  const [editIndex, setEditIndex] = useState(null);
  const [uploadStatus, setUploadStatus] = useState("");

  useEffect(() => {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(students));
  }, [students]);

  // Handle Manual Add / Edit
  const addStudent = (e) => {
    e.preventDefault();

    const newStudent = {
      prn: prn.trim(),
      name: name.trim(),
      department,
      year,
    };

    if (!newStudent.prn || !newStudent.name) {
      alert("Enter a valid PRN and student name.");
      return;
    }
    if (students.some((student, index) => index !== editIndex &&
      String(student.prn).trim().toUpperCase() === newStudent.prn.toUpperCase())) {
      alert("A student with this PRN already exists.");
      return;
    }
    if (editIndex !== null) {
      const updatedStudents = [...students];
      updatedStudents[editIndex] = newStudent;
      setStudents(updatedStudents);
      setEditIndex(null);
    } else {
      setStudents([...students, newStudent]);
    }

    resetForm();
    setView("directory");
    setSelectedIndex(null);
  };

  const startEdit = (index) => {
    const studentToEdit = students[index];
    setPrn(studentToEdit.prn);
    setName(studentToEdit.name);
    setDepartment(studentToEdit.department);
    setYear(studentToEdit.year);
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
    setPrn("");
    setName("");
    setDepartment("");
    setYear("");
  };

  const deleteStudent = (index) => {
    if (window.confirm("Are you sure you want to delete this student?")) {
      const updated = students.filter((_, i) => i !== index);
      setStudents(updated);
      setSelectedIndex(null);
      setView("directory");
      if (editIndex === index) {
        cancelEdit();
      }
    }
  };

  const clearAllStudents = () => {
    if (window.confirm("Are you sure you want to delete all student records?")) {
      setStudents([]);
      setSelectedIndex(null);
      setView("directory");
    }
  };

  // Read department and year from the uploaded roster automatically.
  const handleFileUpload = async (e) => {
    const file = e.target.files[0];
    if (!file) return;
    e.target.value = "";
    setUploadStatus("Reading student roster...");
    try {
      let result;
      if (file.type === "application/pdf" || /\.pdf$/i.test(file.name)) {
        const pdf = await pdfjsLib.getDocument({ data: await file.arrayBuffer() }).promise;
        const lines = [];
        try {
          for (let i = 1; i <= pdf.numPages; i++) {
            const page = await pdf.getPage(i);
            const content = await page.getTextContent();
            lines.push(...pdfTextLines(content.items));
          }
        } finally { await pdf.destroy(); }
        result = parsePDFLines(lines);
      } else {
        result = parseCSV(await file.text());
      }

      if (!result.records.length) {
        setUploadStatus(result.missingHeaders
          ? "No records imported. CSV must include PRN, Name, Department and Year (or Semester) columns."
          : "No records imported. Please use a text-readable roster containing PRN, name, department and year or semester.");
        return;
      }

      const known = new Set(students.map((student) => String(student.prn).trim().toUpperCase()));
      const unique = result.records.filter((student) => {
        const key = String(student.prn).trim().toUpperCase();
        if (known.has(key)) return false;
        known.add(key);
        return true;
      });

      setStudents((prev) => {
        const existing = new Set(prev.map((student) => String(student.prn).trim().toUpperCase()));
        return [...prev, ...unique.filter((student) => !existing.has(student.prn.trim().toUpperCase()))];
      });
      setUploadStatus("Successfully imported " + unique.length + " students. Skipped " +
        (result.records.length - unique.length) + " duplicate PRNs and " + result.skipped +
        " incomplete records. Review the imported student details.");
    } catch (error) {
      console.error(error);
      setUploadStatus("Failed to read the file. Check whether it is a readable PDF or CSV.");
    }
  };

  const filteredStudents = students.map((student, index) => ({ student, index }))
    .filter(({ student }) => [student.name, student.prn, student.department, student.year]
      .some((value) => String(value ?? "").toLowerCase().includes(search.trim().toLowerCase())));
  const selectedStudent = selectedIndex !== null ? students[selectedIndex] : null;
  const studentAllocations = selectedStudent ? getStudentAllocations(selectedStudent.prn) : [];

  const openAdd = () => {
    resetForm();
    setEditIndex(null);
    setSelectedIndex(null);
    setView("add");
  };

  const openImport = () => {
    resetForm();
    setEditIndex(null);
    setUploadStatus("");
    setView("import");
  };

  const backToDirectory = () => {
    cancelEdit();
  };

  return (
    <div>
      <div className="page-header-block">
        <h1 className="page-header-title">Student Records Management</h1>
        <p className="page-header-subtitle">Manage enrolled students and import class rolls</p>
        <div className="title-accent-bar" />
      </div>

      {view !== "directory" && (
        <button className="back-btn" onClick={backToDirectory} style={{ marginBottom: 16 }}>
          <ArrowLeft size={16} /> Back to Student Directory
        </button>
      )}

      {view === "directory" && (
        <div className="form-card" style={{ maxWidth: "100%", width: "100%", boxSizing: "border-box" }}>
          <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", flexWrap: "wrap", gap: 12, marginBottom: 20 }}>
            <div>
              <div className="form-card-header" style={{ marginBottom: 8 }}>
                <Users size={22} color="#166534" /><h2>Student Directory</h2>
              </div>
              <p style={{ margin: 0 }}>Enrolled Students Count: <strong>{students.length}</strong></p>
            </div>
            <div style={{ display: "flex", gap: 8, flexWrap: "wrap", alignItems: "center" }}>
              <button className="save-btn" onClick={openAdd}><UserPlus size={18} /> ADD STUDENT</button>
              <button className="clear-btn" onClick={openImport}><FileUp size={18} /> CHOOSE</button>
              {students.length > 0 && <button className="delete-btn" onClick={clearAllStudents}><Trash size={15} /> Clear All Records</button>}
            </div>
          </div>
          <label htmlFor="student-search">Search Students</label>
          <div style={{ display: "flex", alignItems: "center", gap: 10, marginBottom: 16 }}>
            <Search size={20} color="#166534" style={{ flexShrink: 0 }} />
            <input id="student-search" type="text" value={search} onChange={(e) => setSearch(e.target.value)}
              placeholder="Search by name, PRN, department or year" style={{ flex: 1, minWidth: 0, margin: 0 }} />
            {search && <button className="clear-btn" onClick={() => setSearch("")}>CLEAR</button>}
          </div>
          <p style={{ fontSize: 13, color: "#64748b" }}>Showing {filteredStudents.length} of {students.length} students</p>
          <div className="table-container" style={{ overflowX: "auto" }}>
            <table className="enterprise-table" style={{ minWidth: 650 }}>
              <thead><tr><th>Student Name</th><th>PRN Number</th><th>Department & Year</th><th>Actions</th></tr></thead>
              <tbody>
                {filteredStudents.map(({ student, index }) => (
                  <tr key={index}>
                    <td><strong>{student.name}</strong></td><td><code>{student.prn}</code></td>
                    <td>{student.department} • {student.year}</td>
                    <td>
                      <div className="student-actions" style={{ display: "flex", flexWrap: "wrap", gap: 8 }}>
                        <button className="save-btn" onClick={() => { setSelectedIndex(index); setView("detail"); }}><Eye size={14} /> OPEN</button>
                        <button className="edit-btn" onClick={() => startEdit(index)}><Edit3 size={14} /> EDIT</button>
                        <button className="delete-btn" onClick={() => deleteStudent(index)}><Trash2 size={14} /> DELETE</button>
                      </div>
                    </td>
                  </tr>
                ))}
                {filteredStudents.length === 0 && <tr><td colSpan={4} style={{ textAlign: "center", padding: 24 }}>{students.length === 0 ? "No students added yet. Click ADD STUDENT or CHOOSE." : "No matching students found."}</td></tr>}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {view === "detail" && selectedStudent && (
        <div className="form-card">
          <div className="form-card-header"><UserCheck color="#166534" size={24} /><h2>Student Details</h2></div>
          <table className="enterprise-table"><tbody>
            <tr><th>Student Name</th><td>{selectedStudent.name}</td></tr>
            <tr><th>PRN (Register Number)</th><td>{selectedStudent.prn}</td></tr>
            <tr><th>Department</th><td>{selectedStudent.department}</td></tr>
            <tr><th>Class / Year</th><td>{selectedStudent.year}</td></tr>
          </tbody></table>
          <h3 style={{ marginTop: 24, color: "#166534" }}>Published Examination Seating</h3>
          {studentAllocations.length === 0 ? <p>No published seating allocation.</p> : (
            <div className="table-container" style={{ overflowX: "auto" }}>
              <table className="enterprise-table"><thead><tr><th>Examination / Subject</th><th>Room</th><th>Bench</th><th>Seat</th></tr></thead>
                <tbody>{studentAllocations.map((allocation) => <tr key={allocation.key}>
                  <td>{allocation.exam.name} / {allocation.exam.subject} · {allocation.exam.date}</td>
                  <td>{allocation.room}</td><td>{columnLabel(allocation.bench - 1)}{allocation.row}</td>
                  <td>{allocation.roomMap?.rows?.[allocation.row - 1] ? seatLabel(allocation.row - 1, allocation.roomMap.rows[allocation.row - 1], allocation.bench - 1, allocation.seat - 1) : allocation.seat}</td>
                </tr>)}</tbody>
              </table>
            </div>
          )}
          <div style={{ display: "flex", flexWrap: "wrap", gap: 10, marginTop: 24 }}>
            <button className="edit-btn" onClick={() => startEdit(selectedIndex)}><Edit3 size={16} /> EDIT STUDENT</button>
            <button className="delete-btn" onClick={() => deleteStudent(selectedIndex)}><Trash2 size={16} /> DELETE STUDENT</button>
          </div>
        </div>
      )}

      {/* Bulk PDF / Document Upload Card */}
      {view === "import" && (
      <div className="form-card drag-drop-card" style={{ marginBottom: "28px" }}>
        <div className="upload-icon-box">
          <FileUp size={28} />
        </div>
        <h2>Choose Student Roll (PDF / CSV File)</h2>
        <p style={{ fontSize: "14px", color: "#6B7280", marginBottom: "18px" }}>
          Choose your student roster. Department and year are detected automatically from the file.
        </p>

        <p style={{ fontSize: 13, color: "#166534", marginBottom: 18 }}>
          The file must contain the students' PRNs, names, department and year or semester.
        </p>

        <input
          type="file"
          accept=".pdf,.csv,.txt"
          onChange={handleFileUpload}
          style={{ display: "none" }}
          id="student-file-input"
        />
        <label htmlFor="student-file-input" className="save-btn" style={{ display: "inline-flex", margin: "0 auto", cursor: "pointer" }}>
          <FileUp size={18} /> Select Student Roster File
        </label>

        {uploadStatus && (
          <p style={{ marginTop: "14px", fontWeight: "600", color: uploadStatus.includes("Successfully") ? "#166534" : "#DC2626" }}>
            {uploadStatus}
          </p>
        )}
        <button className="clear-btn" style={{ marginTop: 16 }} onClick={backToDirectory}>BACK TO STUDENTS</button>
      </div>
      )}

      {/* Manual Entry Form */}
      {view === "add" && (
      <div className="form-card">
        <div className="form-card-header">
          <UserPlus size={22} color="#166534" />
          <h2>{editIndex !== null ? "Edit Student Record" : "Add Single Student"}</h2>
        </div>

        <form onSubmit={addStudent}>
          <label>PRN (Register Number)</label>
          <input
            type="text"
            placeholder="Enter PRN e.g. 200101"
            value={prn}
            onChange={(e) => setPrn(e.target.value)}
            required
          />

          <label>Student Name</label>
          <input
            type="text"
            placeholder="Enter full student name"
            value={name}
            onChange={(e) => setName(e.target.value)}
            required
          />

          <label>Department</label>
          <select value={department} onChange={(e) => setDepartment(e.target.value)} required>
            <option value="">Select Department</option>
            <option>Computer Engineering</option>
            <option>Electronics Engineering</option>
            <option>Electrical Engineering</option>
            <option>Mechanical Engineering</option>
            <option>Civil Engineering</option>
            <option>Instrumentation Engineering</option>
          </select>

          <label>Class / Year</label>
          <select value={year} onChange={(e) => setYear(e.target.value)} required>
            <option value="">Select Class / Year</option>
            <option>1st Year</option>
            <option>2nd Year</option>
            <option>3rd Year</option>
          </select>

          <div style={{ display: "flex", gap: "12px", marginTop: "24px" }}>
            <button className="save-btn" type="submit">
              <CheckCircle2 size={18} />
              {editIndex !== null ? "UPDATE STUDENT" : "ADD STUDENT"}
            </button>
            <button type="button" className="clear-btn" onClick={cancelEdit}>CANCEL</button>
          </div>
        </form>
      </div>
      )}

    </div>
  );
}

export default Students;
