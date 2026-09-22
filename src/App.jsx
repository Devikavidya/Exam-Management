import { useEffect, useMemo, useState } from "react";
import * as pdfjsLib from "pdfjs-dist";
import {
  LayoutDashboard,
  BookOpen,
  Users,
  School,
  Armchair,
  Search,
  Bell,
  FileUp,
  Trash2,
  Edit3,
  CheckCircle2,
  Sparkles,
  Plus,
  ChevronRight,
  Calendar,
  Clock,
  UserCheck,
  Layers,
  ShieldCheck,
  ArrowLeft
} from "lucide-react";
import "./App.css";
import Students from "./pages/Students";
import Classrooms from "./pages/Classrooms";
import Seating from "./pages/Seating";

// Configure PDF.js worker
pdfjsLib.GlobalWorkerOptions.workerSrc = `//cdnjs.cloudflare.com/ajax/libs/pdf.js/${pdfjsLib.version}/pdf.worker.min.js`;

const EXAMS_STORAGE_KEY = "college-seating-exams";

function App() {
  const [page, setPage] = useState("dashboard");
  const [studentCount, setStudentCount] = useState(0);
  const [classroomCount, setClassroomCount] = useState(0);
  const [seatCount, setSeatCount] = useState(0);

  const [exams, setExams] = useState(() => {
    try {
      const saved = JSON.parse(localStorage.getItem(EXAMS_STORAGE_KEY) || "[]");
      return Array.isArray(saved) ? saved : [];
    } catch {
      return [];
    }
  });

  const [exam, setExam] = useState({
    name: "",
    subject: "",
    subjectCode: "",
    examCode: "",
    date: "",
    startTime: "",
    endTime: "",
  });

  const [editIndex, setEditIndex] = useState(null);
  const [uploadStatus, setUploadStatus] = useState("");

  // Sync exams state to localStorage
  useEffect(() => {
    localStorage.setItem(EXAMS_STORAGE_KEY, JSON.stringify(exams));
  }, [exams]);

  useEffect(() => {
    try {
      const savedStudents = JSON.parse(
        localStorage.getItem("college-seating-students") || "[]"
      );
      const savedRooms = JSON.parse(
        localStorage.getItem("college-seating-rooms") || "[]"
      );

      setStudentCount(Array.isArray(savedStudents) ? savedStudents.length : 0);
      setClassroomCount(Array.isArray(savedRooms) ? savedRooms.length : 0);
      setSeatCount(
        Array.isArray(savedRooms)
          ? savedRooms.reduce(
              (total, room) => total + Number(room.capacity || 0),
              0
            )
          : 0
      );
    } catch {
      setStudentCount(0);
      setClassroomCount(0);
      setSeatCount(0);
    }
  }, [page]);

  const stats = useMemo(
    () => [
      { label: "Active Exams", value: exams.length, icon: BookOpen },
      { label: "Registered Students", value: studentCount, icon: Users },
      { label: "Configured Halls", value: classroomCount, icon: School },
      { label: "Total Capacity", value: seatCount, icon: Armchair },
    ],
    [exams.length, studentCount, classroomCount, seatCount]
  );

  const handleChange = (e) => {
    setExam({
      ...exam,
      [e.target.name]: e.target.value,
    });
  };

  const saveExam = (e) => {
    e.preventDefault();

    if (editIndex !== null) {
      const updatedExams = [...exams];
      updatedExams[editIndex] = { ...exam };
      setExams(updatedExams);
      setEditIndex(null);
      alert("Exam details updated successfully!");
    } else {
      setExams([...exams, { ...exam }]);
      alert("Exam created successfully!");
    }

    setExam({
      name: "",
      subject: "",
      subjectCode: "",
      examCode: "",
      date: "",
      startTime: "",
      endTime: "",
    });
  };

  const editExamHandler = (index) => {
    setExam(exams[index]);
    setEditIndex(index);
    window.scrollTo({ top: 0, behavior: "smooth" });
  };

  const deleteExamHandler = (index) => {
    if (window.confirm("Are you sure you want to delete this examination?")) {
      setExams(exams.filter((_, i) => i !== index));
      if (editIndex === index) {
        setEditIndex(null);
        setExam({
          name: "",
          subject: "",
          subjectCode: "",
          examCode: "",
          date: "",
          startTime: "",
          endTime: "",
        });
      }
    }
  };

  const clearAllExams = () => {
    if (window.confirm("Are you sure you want to clear all examination records?")) {
      setExams([]);
    }
  };

  // PDF Upload & Parser for Exam Timetables
  const handleExamFileUpload = async (e) => {
    const file = e.target.files[0];
    if (!file) return;

    if (file.type === "application/pdf") {
      setUploadStatus("Parsing Exam Timetable PDF...");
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

        parseAndAddExamsFromText(fullText);
      } catch (err) {
        console.error(err);
        setUploadStatus("Failed to parse PDF timetable. Please check file layout.");
      }
    } else {
      setUploadStatus("Parsing file text...");
      const reader = new FileReader();
      reader.onload = (event) => {
        parseAndAddExamsFromText(event.target.result);
      };
      reader.readAsText(file);
    }
  };

  // Extract Subject Code, Dates, and Exam Names from Text/PDF
  const parseAndAddExamsFromText = (text) => {
    const lines = text.split("\n");
    const extractedExams = [];

    const codeRegex = /([A-Z]{2,4}\d{3,4}|\d{4})/i;
    const dateRegex = /(\d{4}-\d{2}-\d{2}|\d{2}[\/-]\d{2}[\/-]\d{4})/;

    lines.forEach((line) => {
      const codeMatch = line.match(codeRegex);
      if (codeMatch) {
        const subjectCode = codeMatch[0];
        const dateMatch = line.match(dateRegex);
        const dateStr = dateMatch ? dateMatch[0] : new Date().toISOString().split("T")[0];

        let subjectName = line
          .replace(subjectCode, "")
          .replace(dateStr, "")
          .replace(/[^a-zA-Z0-9\s]/g, "")
          .trim();

        if (!subjectName || subjectName.length < 3) {
          subjectName = `Subject ${subjectCode}`;
        }

        extractedExams.push({
          name: "Series Examination 1",
          subject: subjectName,
          subjectCode: subjectCode,
          examCode: `EXAM-${subjectCode}`,
          date: dateStr,
          startTime: "09:30",
          endTime: "12:30",
        });
      }
    });

    if (extractedExams.length > 0) {
      setExams((prev) => [...prev, ...extractedExams]);
      setUploadStatus(`Successfully imported ${extractedExams.length} examinations!`);
    } else {
      setUploadStatus("No valid exam subjects or codes found in the uploaded file.");
    }
  };

  // Helper to render the active page content
  const renderPageContent = () => {
    if (page === "exam") {
      return (
        <div className="dashboard">
          <button className="back-btn" onClick={() => setPage("dashboard")}>
            <ArrowLeft size={16} /> Back to Dashboard
          </button>

          <div className="page-header-block">
            <h1 className="page-header-title">Examination Management</h1>
            <p className="page-header-subtitle">Create single schedules or bulk import series exam timetables from PDF/CSV</p>
            <div className="title-accent-bar" />
          </div>

          {/* Bulk Exam Timetable Upload Box */}
          <div className="form-card drag-drop-card" style={{ marginBottom: "24px" }}>
            <div className="upload-icon-box">
              <FileUp size={28} />
            </div>
            <h2>Bulk Import Timetable (PDF / CSV File)</h2>
            <p style={{ fontSize: "14px", color: "#6B7280", marginBottom: "16px" }}>
              Upload your examination schedule PDF to automatically extract subjects, dates, and codes.
            </p>

            <input
              type="file"
              accept=".pdf,.csv,.txt"
              onChange={handleExamFileUpload}
              style={{ display: "none" }}
              id="exam-file-input"
            />
            <label htmlFor="exam-file-input" className="save-btn" style={{ display: "inline-flex", margin: "0 auto", cursor: "pointer" }}>
              <FileUp size={18} /> Select Schedule File
            </label>

            {uploadStatus && (
              <p style={{ marginTop: "14px", fontWeight: "600", color: uploadStatus.includes("Successfully") ? "#166534" : "#DC2626" }}>
                {uploadStatus}
              </p>
            )}
          </div>

          {/* Manual Exam Form */}
          <div className="form-card">
            <div className="form-card-header">
              <BookOpen size={22} color="#166534" />
              <h2>{editIndex !== null ? "Edit Examination" : "Single Examination Form"}</h2>
            </div>

            <form onSubmit={saveExam}>
              <label>Exam Name</label>
              <input
                name="name"
                placeholder="Example: Series Examination 1"
                value={exam.name}
                onChange={handleChange}
                required
              />

              <label>Subject Title</label>
              <input
                name="subject"
                placeholder="Example: Data Structures & Algorithms"
                value={exam.subject}
                onChange={handleChange}
                required
              />

              <label>Subject Code</label>
              <input
                name="subjectCode"
                placeholder="Example: CST301"
                value={exam.subjectCode}
                onChange={handleChange}
                required
              />

              <label>Exam Code</label>
              <input
                name="examCode"
                placeholder="Example: SER-2026-01"
                value={exam.examCode}
                onChange={handleChange}
                required
              />

              <label>Exam Date</label>
              <input
                type="date"
                name="date"
                value={exam.date}
                onChange={handleChange}
                required
              />

              <div className="time-row">
                <div>
                  <label>Start Time</label>
                  <input
                    type="time"
                    name="startTime"
                    value={exam.startTime}
                    onChange={handleChange}
                    required
                  />
                </div>

                <div>
                  <label>End Time</label>
                  <input
                    type="time"
                    name="endTime"
                    value={exam.endTime}
                    onChange={handleChange}
                    required
                  />
                </div>
              </div>

              <div style={{ display: "flex", gap: "12px", marginTop: "24px" }}>
                <button className="save-btn" type="submit">
                  <CheckCircle2 size={18} />
                  {editIndex !== null ? "UPDATE EXAM" : "SAVE EXAM"}
                </button>
                {editIndex !== null && (
                  <button
                    type="button"
                    className="clear-btn"
                    onClick={() => {
                      setEditIndex(null);
                      setExam({
                        name: "",
                        subject: "",
                        subjectCode: "",
                        examCode: "",
                        date: "",
                        startTime: "",
                        endTime: "",
                      });
                    }}
                  >
                    CANCEL
                  </button>
                )}
              </div>
            </form>
          </div>

          {/* Saved Examinations List */}
          {exams.length > 0 && (
            <div className="form-card saved-exam-card" style={{ marginTop: "32px" }}>
              <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: "20px" }}>
                <h2>Upcoming Examinations ({exams.length})</h2>
                <button className="delete-btn" onClick={clearAllExams}>
                  <Trash2 size={15} /> Clear All
                </button>
              </div>

              {exams.map((item, index) => (
                <div key={index} className="table-container" style={{ marginBottom: "24px" }}>
                  <table className="enterprise-table">
                    <tbody>
                      <tr>
                        <th>Exam Name</th>
                        <td><strong>{item.name}</strong></td>
                      </tr>
                      <tr>
                        <th>Subject</th>
                        <td>{item.subject} ({item.subjectCode})</td>
                      </tr>
                      <tr>
                        <th>Exam Code</th>
                        <td><code>{item.examCode}</code></td>
                      </tr>
                      <tr>
                        <th>Exam Date</th>
                        <td>{item.date}</td>
                      </tr>
                      <tr>
                        <th>Time Window</th>
                        <td>{item.startTime} - {item.endTime}</td>
                      </tr>
                    </tbody>
                  </table>

                  <div style={{ padding: "12px 18px", background: "#F8FBF9", display: "flex", justifyContent: "flex-end", gap: "10px", borderTop: "1px solid #DDEFE2" }}>
                    <button className="edit-btn" onClick={() => editExamHandler(index)}>
                      <Edit3 size={14} /> EDIT
                    </button>
                    <button className="delete-btn" onClick={() => deleteExamHandler(index)}>
                      <Trash2 size={14} /> DELETE
                    </button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      );
    }

    if (page === "students") {
      return (
        <div className="dashboard">
          <button className="back-btn" onClick={() => setPage("dashboard")}>
            <ArrowLeft size={16} /> Back to Dashboard
          </button>
          <Students />
        </div>
      );
    }

    if (page === "classrooms") {
      return (
        <div className="dashboard">
          <button className="back-btn" onClick={() => setPage("dashboard")}>
            <ArrowLeft size={16} /> Back to Dashboard
          </button>
          <Classrooms />
        </div>
      );
    }

    if (page === "seating") {
      return (
        <div className="dashboard">
          <button className="back-btn" onClick={() => setPage("dashboard")}>
            <ArrowLeft size={16} /> Back to Dashboard
          </button>
          <Seating />
        </div>
      );
    }

    return (
      <div className="dashboard">
        <div className="page-header-block">
          <h1 className="page-header-title">Exam Management</h1>
          <p className="page-header-subtitle">Examination management, student records, classrooms and seating matrix system</p>
          <div className="title-accent-bar" />
        </div>

        <div className="welcome-box">
          <div>
            <h2>Welcome back, Administrator</h2>
            <p>Manage series examination timetables, student enrollments, exam halls, and generate seating plans.</p>
          </div>
          <div className="welcome-icon-wrap">
            <ShieldCheck size={32} />
          </div>
        </div>

        <div className="dashboard-stats">
          {stats.map((item) => {
            const IconComp = item.icon;
            return (
              <div className="stat-card" key={item.label}>
                <div className="stat-icon-wrap">
                  <IconComp size={24} />
                </div>
                <div className="stat-info">
                  <span>{item.label}</span>
                  <strong>{item.value}</strong>
                </div>
              </div>
            );
          })}
        </div>

        <h3 className="section-title">Core Management Modules</h3>

        <div className="cards">
          <div className="card" onClick={() => setPage("exam")}>
            <div className="card-icon-header">
              <div className="card-icon-box">
                <BookOpen size={24} />
              </div>
              <ChevronRight size={18} color="#166534" />
            </div>
            <h2>Examinations</h2>
            <p>Configure series exam schedules, upload timetables, and set time windows.</p>
            <span className="card-action-link">Open Module <ChevronRight size={16} /></span>
          </div>

          <div className="card" onClick={() => setPage("students")}>
            <div className="card-icon-header">
              <div className="card-icon-box">
                <Users size={24} />
              </div>
              <ChevronRight size={18} color="#166534" />
            </div>
            <h2>Students</h2>
            <p>Add and manage student register records, departments, and bulk CSV uploads.</p>
            <span className="card-action-link">Open Module <ChevronRight size={16} /></span>
          </div>

          <div className="card" onClick={() => setPage("classrooms")}>
            <div className="card-icon-header">
              <div className="card-icon-box">
                <School size={24} />
              </div>
              <ChevronRight size={18} color="#166534" />
            </div>
            <h2>Classrooms</h2>
            <p>Configure exam halls, row/bench configurations, and enable active halls.</p>
            <span className="card-action-link">Open Module <ChevronRight size={16} /></span>
          </div>

          <div className="card" onClick={() => setPage("seating")}>
            <div className="card-icon-header">
              <div className="card-icon-box">
                <Armchair size={24} />
              </div>
              <ChevronRight size={18} color="#166534" />
            </div>
            <h2>Seating Arrangement</h2>
            <p>Generate examination seating matrix, apply spacing rules, and export PDF plans.</p>
            <span className="card-action-link">Open Module <ChevronRight size={16} /></span>
          </div>
        </div>
      </div>
    );
  };

  return (
    <div className="app-container">
      {/* Floating Deep Forest Green Sidebar */}
      <aside className="app-sidebar">
        <div className="sidebar-header">
          <div className="sidebar-logo-icon">
            <School size={22} />
          </div>
          <div>
            <div className="sidebar-title">Campus ERP</div>
            <div className="sidebar-subtitle">University Portal</div>
          </div>
        </div>

        <nav className="sidebar-menu">
          <button
            className={`sidebar-item ${page === "dashboard" ? "active" : ""}`}
            onClick={() => setPage("dashboard")}
          >
            <span className="item-icon"><LayoutDashboard size={20} /></span>
            <span>Dashboard</span>
          </button>
          <button
            className={`sidebar-item ${page === "exam" ? "active" : ""}`}
            onClick={() => setPage("exam")}
          >
            <span className="item-icon"><BookOpen size={20} /></span>
            <span>Examinations</span>
          </button>
          <button
            className={`sidebar-item ${page === "students" ? "active" : ""}`}
            onClick={() => setPage("students")}
          >
            <span className="item-icon"><Users size={20} /></span>
            <span>Students</span>
          </button>
          <button
            className={`sidebar-item ${page === "classrooms" ? "active" : ""}`}
            onClick={() => setPage("classrooms")}
          >
            <span className="item-icon"><School size={20} /></span>
            <span>Classrooms</span>
          </button>
          <button
            className={`sidebar-item ${page === "seating" ? "active" : ""}`}
            onClick={() => setPage("seating")}
          >
            <span className="item-icon"><Armchair size={20} /></span>
            <span>Seating Layout</span>
          </button>
        </nav>
      </aside>

      {/* Main Content Wrapper */}
      <div className="main-wrapper">
        <header className="app-topbar">
          <div className="topbar-left">
            <div className="topbar-breadcrumb">
              <span>Portal</span> / <span style={{ color: "#166534" }}>{page.toUpperCase()}</span>
            </div>
            <h2 className="topbar-page-title">
              {page === "dashboard" && "Dashboard Overview"}
              {page === "exam" && "Examination Schedules"}
              {page === "students" && "Student Records Directory"}
              {page === "classrooms" && "Classroom Configuration"}
              {page === "seating" && "Seating Arrangement Matrix"}
            </h2>
          </div>

          <div className="topbar-right">
            <div className="topbar-search">
              <span className="search-icon"><Search size={16} /></span>
              <input type="text" placeholder="Search portal..." />
            </div>

            <button className="icon-button" title="Notifications">
              <Bell size={18} />
              <span className="notification-badge" />
            </button>

            <div className="profile-button">
              <div className="profile-avatar">AD</div>
              <span>Administrator</span>
            </div>
          </div>
        </header>

        {renderPageContent()}
      </div>
    </div>
  );
}

export default App;