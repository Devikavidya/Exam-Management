import { useEffect, useState } from "react";
import * as pdfjsLib from "pdfjs-dist";
import {
  Users,
  UserPlus,
  FileUp,
  Edit3,
  Trash2,
  Trash,
  CheckCircle2,
  UserCheck
} from "lucide-react";

// Set worker source for PDF.js parsing
pdfjsLib.GlobalWorkerOptions.workerSrc = `//cdnjs.cloudflare.com/ajax/libs/pdf.js/${pdfjsLib.version}/pdf.worker.min.js`;

const STORAGE_KEY = "college-seating-students";

function Students() {
  const [students, setStudents] = useState(() => {
    try {
      const saved = JSON.parse(localStorage.getItem(STORAGE_KEY) || "[]");
      return Array.isArray(saved) ? saved : [];
    } catch {
      return [];
    }
  });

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

    if (editIndex !== null) {
      const updatedStudents = [...students];
      updatedStudents[editIndex] = newStudent;
      setStudents(updatedStudents);
      setEditIndex(null);
    } else {
      setStudents([...students, newStudent]);
    }

    resetForm();
  };

  const startEdit = (index) => {
    const studentToEdit = students[index];
    setPrn(studentToEdit.prn);
    setName(studentToEdit.name);
    setDepartment(studentToEdit.department);
    setYear(studentToEdit.year);
    setEditIndex(index);
    window.scrollTo({ top: 0, behavior: "smooth" });
  };

  const cancelEdit = () => {
    setEditIndex(null);
    resetForm();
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
      if (editIndex === index) {
        cancelEdit();
      }
    }
  };

  const clearAllStudents = () => {
    if (window.confirm("Are you sure you want to delete all student records?")) {
      setStudents([]);
    }
  };

  // Handle PDF Upload and Parse
  const handleFileUpload = async (e) => {
    const file = e.target.files[0];
    if (!file) return;

    if (file.type === "application/pdf") {
      setUploadStatus("Parsing PDF file...");
      try {
        const fileArrayBuffer = await file.arrayBuffer();
        const pdf = await pdfjsLib.getDocument({ data: fileArrayBuffer }).promise;
        let fullText = "";

        for (let i = 1; i <= pdf.numPages; i++) {
          const page = await pdf.getPage(i);
          const textContent = await page.getTextContent();
          const pageText = textContent.items.map((item) => item.str).join(" ");
          fullText += pageText + "\n";
        }

        parseAndAddStudentsFromText(fullText);
      } catch (err) {
        console.error(err);
        setUploadStatus("Failed to parse PDF. Please check file format.");
      }
    } else {
      // CSV or plain text parsing
      setUploadStatus("Parsing text/CSV file...");
      const reader = new FileReader();
      reader.onload = (event) => {
        parseAndAddStudentsFromText(event.target.result);
      };
      reader.readAsText(file);
    }
  };

  // Flexible parser for student details from extracted text
  const parseAndAddStudentsFromText = (text) => {
    const lines = text.split("\n");
    const extractedList = [];

    const prnRegex = /([A-Z0-9]{6,12})/i;

    lines.forEach((line) => {
      const match = line.match(prnRegex);
      if (match) {
        const foundPrn = match[0];
        let extractedName = line.replace(foundPrn, "").replace(/[^a-zA-Z\s]/g, "").trim();

        if (extractedName.length > 2) {
          extractedList.push({
            prn: foundPrn,
            name: extractedName,
            department: department || "Computer Engineering",
            year: year || "3rd Year",
          });
        }
      }
    });

    if (extractedList.length > 0) {
      setStudents((prev) => [...prev, ...extractedList]);
      setUploadStatus(`Successfully imported ${extractedList.length} students!`);
    } else {
      setUploadStatus("No valid student records found in the uploaded file.");
    }
  };

  return (
    <div>
      <div className="page-header-block">
        <h1 className="page-header-title">Student Records Management</h1>
        <p className="page-header-subtitle">Enroll individual students or bulk upload class rolls via PDF / CSV documents</p>
        <div className="title-accent-bar" />
      </div>

      <div className="student-summary" style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: "24px" }}>
        <div>
          <span>Enrolled Students Count: <strong>{students.length}</strong></span>
        </div>
        {students.length > 0 && (
          <button className="delete-btn" onClick={clearAllStudents}>
            <Trash size={15} /> Clear All Records
          </button>
        )}
      </div>

      {/* Bulk PDF / Document Upload Card */}
      <div className="form-card drag-drop-card" style={{ marginBottom: "28px" }}>
        <div className="upload-icon-box">
          <FileUp size={28} />
        </div>
        <h2>Bulk Import Student Roll (PDF / CSV File)</h2>
        <p style={{ fontSize: "14px", color: "#6B7280", marginBottom: "18px" }}>
          Select default Department and Class below, then choose or drag your student roster file.
        </p>

        <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: "16px", marginBottom: "18px", textAlign: "left" }}>
          <div>
            <label>Default Department for Import</label>
            <select value={department} onChange={(e) => setDepartment(e.target.value)}>
              <option value="">Select Department</option>
              <option>Computer Engineering</option>
              <option>Electronics Engineering</option>
              <option>Electrical Engineering</option>
              <option>Mechanical Engineering</option>
              <option>Civil Engineering</option>
              <option>Instrumentation Engineering</option>
            </select>
          </div>

          <div>
            <label>Default Class / Year for Import</label>
            <select value={year} onChange={(e) => setYear(e.target.value)}>
              <option value="">Select Class / Year</option>
              <option>1st Year</option>
              <option>2nd Year</option>
              <option>3rd Year</option>
            </select>
          </div>
        </div>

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
      </div>

      {/* Manual Entry Form */}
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
            {editIndex !== null && (
              <button type="button" className="clear-btn" onClick={cancelEdit}>
                CANCEL
              </button>
            )}
          </div>
        </form>
      </div>

      {/* Student List */}
      {students.length > 0 && (
        <div className="form-card" style={{ marginTop: "32px" }}>
          <div className="form-card-header">
            <UserCheck size={22} color="#166534" />
            <h2>Student Directory ({students.length})</h2>
          </div>

          <div className="table-container">
            <table className="enterprise-table">
              <thead>
                <tr>
                  <th>Student Name</th>
                  <th>PRN Number</th>
                  <th>Department & Year</th>
                  <th style={{ textAlign: "right" }}>Actions</th>
                </tr>
              </thead>
              <tbody>
                {students.map((student, index) => (
                  <tr key={index}>
                    <td><strong>{student.name}</strong></td>
                    <td><code>{student.prn}</code></td>
                    <td>{student.department} • {student.year}</td>
                    <td style={{ textAlign: "right" }}>
                      <div className="student-actions" style={{ justifyContent: "flex-end" }}>
                        <button className="edit-btn" onClick={() => startEdit(index)}>
                          <Edit3 size={14} /> EDIT
                        </button>
                        <button className="delete-btn" onClick={() => deleteStudent(index)}>
                          <Trash2 size={14} /> DELETE
                        </button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </div>
  );
}

export default Students;