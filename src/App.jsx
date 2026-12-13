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
import Classrooms, { DEFAULT_CLASSROOMS } from "./pages/Classrooms";
import Seating from "./pages/Seating";
import DiplomaExams from "./pages/DiplomaExams";
import ExamTypes from "./pages/ExamTypes";
import AdminLogin from "./pages/AdminLogin";
import { LogOut } from "lucide-react";
import { readList, scheduleKey, ALLOCATIONS_KEY, activeSchedules, removePublishedPlans } from "./utils/studentSeating";
import { searchPortal } from "./utils/portalSearch";

// Configure PDF.js worker
pdfjsLib.GlobalWorkerOptions.workerSrc = `//cdnjs.cloudflare.com/ajax/libs/pdf.js/${pdfjsLib.version}/pdf.worker.min.js`;

const EXAMS_STORAGE_KEY = "college-seating-exams";
const GROUPS_STORAGE_KEY = "college-examination-groups";
const OPTIONS_STORAGE_KEY = "college-examination-options";
const DEFAULT_OPTIONS = { types: ["Diploma"], schemes: ["2019", "2021", "2026"] };
const emptySchedule = () => ({ subject: "", subjectCode: "", date: "", startTime: "", endTime: "" });

// Generate record IDs on both HTTPS/localhost and local-network HTTP.
function newRecordId() {
  if (typeof globalThis.crypto?.randomUUID === "function") {
    return globalThis.crypto.randomUUID();
  }
  const bytes = new Uint8Array(16);
  globalThis.crypto.getRandomValues(bytes);
  bytes[6] = (bytes[6] & 15) | 64;
  bytes[8] = (bytes[8] & 63) | 128;
  const hex = Array.from(bytes, (byte) => byte.toString(16).padStart(2, "0")).join("");
  return [hex.slice(0,8), hex.slice(8,12), hex.slice(12,16), hex.slice(16,20), hex.slice(20)].join("-");
}

function App({ user, onLogout }) {
  const [page, setPage] = useState("dashboard");
  const [portalQuery, setPortalQuery] = useState("");
  const [portalOpen, setPortalOpen] = useState(false);
  const [portalTarget, setPortalTarget] = useState(null);
  const [navigationVersion, setNavigationVersion] = useState(0);
  const [scheduleView, setScheduleView] = useState("directory");
  const [scheduleSearch, setScheduleSearch] = useState("");
  const [selectedScheduleKey, setSelectedScheduleKey] = useState("");
  const resetScheduleView = () => {
    setScheduleView("directory");
    setScheduleSearch("");
    setSelectedScheduleKey("");
  };
  const navigate = (next) => {
    resetScheduleView();
    setPortalTarget(null);
    setNavigationVersion((n) => n + 1);
    setPortalOpen(false);
    setPortalQuery("");
    setPage(next);
  };
  const [revision, setRevision] = useState("");
  const [examType, setExamType] = useState("");
  const [options, setOptions] = useState(() => {
    try {
      const saved = JSON.parse(localStorage.getItem(OPTIONS_STORAGE_KEY) || "null");
      if (saved && Array.isArray(saved.types) && Array.isArray(saved.schemes)) return saved;
    } catch {}
    return DEFAULT_OPTIONS;
  });
  useEffect(() => { localStorage.setItem(OPTIONS_STORAGE_KEY, JSON.stringify(options)); }, [options]);
  const [groupId, setGroupId] = useState(null);
  const [groups, setGroups] = useState(() => {
    try {
      const saved = JSON.parse(localStorage.getItem(GROUPS_STORAGE_KEY) || "[]");
      return Array.isArray(saved) ? saved : [];
    } catch { return []; }
  });
  const activeGroup = groups.find((group) => group.id === groupId);
  useEffect(() => { localStorage.setItem(GROUPS_STORAGE_KEY, JSON.stringify(groups)); }, [groups]);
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

  const [exam, setExam] = useState(emptySchedule);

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

  const availableExams = activeSchedules(exams, groups);
  const stats = useMemo(
    () => [
      { label: "Saved Exam Schedules", value: availableExams.length, icon: BookOpen },
      { label: "Registered Students", value: studentCount, icon: Users },
      { label: "Configured Halls", value: classroomCount, icon: School },
      { label: "Total Capacity", value: seatCount, icon: Armchair },
    ],
    [availableExams.length, studentCount, classroomCount, seatCount]
  );

  const handleChange = (e) => {
    setExam({
      ...exam,
      [e.target.name]: e.target.value,
    });
  };

  const scopedExams = exams.map((item, index) => ({ item, index }))
    .filter(({ item }) => groupId === "legacy" ? !item.groupId : item.groupId === groupId);

  const optionMatches = (group, kind, value) =>
    kind === "types" ? (group.examType || "Diploma") === value : group.revision === value;

  const addOption = (kind, value) => {
    if (options[kind].some((item) => item.toLowerCase() === value.toLowerCase())) {
      alert("This option already exists.");
      return false;
    }
    setOptions((prev) => ({ ...prev, [kind]: [...prev[kind], value] }));
    return true;
  };

  const editOption = (kind, current, value) => {
    if (options[kind].some((item) => item !== current && item.toLowerCase() === value.toLowerCase())) {
      alert("This option already exists.");
      return false;
    }
    const field = kind === "types" ? "examType" : "revision";
    const affected = new Set(groups.filter((g) => optionMatches(g, kind, current)).map((g) => g.id));
    setOptions((prev) => ({ ...prev, [kind]: prev[kind].map((item) => item === current ? value : item) }));
    setGroups((prev) => prev.map((g) => affected.has(g.id) ? { ...g, [field]: value } : g));
    setExams((prev) => prev.map((item) => affected.has(item.groupId) ? { ...item, [field]: value } : item));
    if (kind === "types" && examType === current) setExamType(value);
    if (kind === "schemes" && revision === current) setRevision(value);
    return true;
  };

  const deleteOption = (kind, value) => {
    if (!value || !options[kind]?.includes(value)) return false;

    const affectedGroups = groups.filter((g) => optionMatches(g, kind, value));
    const affectedIds = new Set(affectedGroups.map((g) => g.id));
    const affectedSchedules = exams.filter((item) => affectedIds.has(item.groupId));
    const affectedKeys = new Set(affectedSchedules.map(scheduleKey));

    let savedPlans;
    try {
      savedPlans = JSON.parse(localStorage.getItem(ALLOCATIONS_KEY) || "[]");
      if (!Array.isArray(savedPlans)) throw new Error("Invalid seating data");
    } catch {
      alert("Published seating data could not be read safely. No records were deleted.");
      return false;
    }

    const affectedPlans = savedPlans.filter((plan) => affectedKeys.has(plan.key));
    const label = kind === "types" ? "examination type" : "scheme / revision";
    const message = "Delete " + label + ' "' + value + '"?\n\n' +
      "This will permanently remove " + affectedGroups.length + " examination(s), " +
      affectedSchedules.length + " schedule(s), and " + affectedPlans.length +
      " published seating plan(s) linked to this option.\n\n" +
      "Other examination types/revisions, students and classrooms will not be deleted. Continue?";

    if (!window.confirm(message)) return false;

    // Remove only published plans belonging to the schedules being deleted.
    try {
      if (affectedPlans.length) {
        localStorage.setItem(ALLOCATIONS_KEY, JSON.stringify(savedPlans.filter((plan) => !affectedKeys.has(plan.key))));
      }
    } catch {
      alert("Unable to update published seating. No examinations were deleted.");
      return false;
    }

    const nextGroups = groups.filter((g) => !affectedIds.has(g.id));
    const nextExams = exams.filter((item) => !affectedIds.has(item.groupId));
    const nextOptions = { ...options, [kind]: options[kind].filter((item) => item !== value) };
    localStorage.setItem(GROUPS_STORAGE_KEY, JSON.stringify(nextGroups));
    localStorage.setItem(EXAMS_STORAGE_KEY, JSON.stringify(nextExams));
    localStorage.setItem(OPTIONS_STORAGE_KEY, JSON.stringify(nextOptions));
    setGroups(nextGroups);
    setExams(nextExams);
    setOptions(nextOptions);

    if (affectedIds.has(groupId)) {
      setGroupId(null);
      setExam(emptySchedule());
      setEditIndex(null);
      resetScheduleView();
    }
    if (kind === "types" && examType === value) setExamType("");
    if (kind === "schemes" && revision === value) setRevision("");
    return true;
  };

  const openGroup = (id) => {
    setGroupId(id);
    setExam(emptySchedule());
    setEditIndex(null);
    setUploadStatus("");
    navigate("timetable");
  };

  const saveGroup = (group) => {
    const title = String(group.title ?? "").trim();
    const code = String(group.code ?? "").trim();
    if (!examType || !revision || !options.types.includes(examType) ||
        !options.schemes.includes(revision) || !title ||
        !["series", "semester"].includes(group.type) ||
        (group.type === "semester" && !code)) return false;

    const id = group.id || newRecordId();
    if (group.id && !groups.some((g) => g.id === id)) return false;
    const record = { ...group, title, code: group.type === "series" ? "" : code, id, examType, revision };
    const nextGroups = group.id ? groups.map((g) => g.id === id ? record : g) : [...groups, record];
    const nextExams = group.id ? exams.map((item) => item.groupId === id
      ? { ...item, name: record.title, parentExamCode: record.code } : item) : exams;

    // Persist immediately; report storage errors to the form instead of silently closing it.
    localStorage.setItem(GROUPS_STORAGE_KEY, JSON.stringify(nextGroups));
    if (group.id) localStorage.setItem(EXAMS_STORAGE_KEY, JSON.stringify(nextExams));
    setGroups(nextGroups);
    if (group.id) setExams(nextExams);
    return true;
  };

  const deleteGroup = (id) => {
    const linked = exams.filter((item) => item.groupId === id);
    if (!window.confirm("Delete this examination and its " + linked.length + " schedules and published seating plans?")) return false;
    try {
      removePublishedPlans(linked);
      const nextExams = exams.filter((item) => item.groupId !== id);
      const nextGroups = groups.filter((g) => g.id !== id);
      localStorage.setItem(EXAMS_STORAGE_KEY, JSON.stringify(nextExams));
      localStorage.setItem(GROUPS_STORAGE_KEY, JSON.stringify(nextGroups));
      setExams(nextExams);
      setGroups(nextGroups);
      if (groupId === id) { setGroupId(null); resetScheduleView(); }
      return true;
    } catch (err) {
      alert("Unable to delete the examination: " + err.message);
      return false;
    }
  };

  const scheduleRecord = (fields, existing = {}) => ({
    ...existing, ...fields,
    name: activeGroup?.title || existing.name || "Previous examination",
    examCode: existing.examCode || newRecordId(),
    parentExamCode: activeGroup?.code || existing.parentExamCode || "",
    ...(activeGroup ? { groupId: activeGroup.id, revision: activeGroup.revision, examType: activeGroup.examType || "Diploma" } : {})
  });

  const saveExam = (e) => {
    e.preventDefault();
    if (editIndex !== null) {
      setExams((prev) => prev.map((item, index) =>
        index === editIndex ? scheduleRecord(exam, item) : item));
    } else {
      const record = scheduleRecord(exam);
      setExams((prev) => [...prev, record]);
    }
    setEditIndex(null);
    setExam(emptySchedule());
    setScheduleView("directory");
    setSelectedScheduleKey("");
    alert("Schedule saved successfully!");
  };

  const editExamHandler = (index) => {
    const { subject, subjectCode, date, startTime, endTime } = exams[index];
    setExam({ subject, subjectCode, date, startTime, endTime });
    setEditIndex(index);
    setScheduleView("form");
    window.scrollTo({ top: 0, behavior: "smooth" });
  };

  const finishScheduleDeletion = (removed) => {
    try {
      removePublishedPlans(removed);
      const removeSet = new Set(removed);
      const next = exams.filter((item) => !removeSet.has(item));
      localStorage.setItem(EXAMS_STORAGE_KEY, JSON.stringify(next));
      setExams(next);
      setEditIndex(null);
      setExam(emptySchedule());
      setScheduleView("directory");
      setSelectedScheduleKey("");
      return true;
    } catch (err) {
      alert("Unable to delete the schedule: " + err.message);
      return false;
    }
  };

  const deleteExamHandler = (index) => {
    const item = exams[index];
    if (item && window.confirm("Delete this schedule and its published seating allocation?")) {
      finishScheduleDeletion([item]);
    }
  };

  const clearAllExams = () => {
    if (window.confirm("Clear all schedules and published seating for this examination only?")) {
      finishScheduleDeletion(exams.filter((item) => groupId === "legacy" ? !item.groupId : item.groupId === groupId));
    }
  };

  // PDF Upload & Parser for Exam Timetables
  const handleExamFileUpload = async (e) => {
    const file = e.target.files[0];
    if (!file) return;
    e.target.value = "";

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

        extractedExams.push(scheduleRecord({
          subject: subjectName,
          subjectCode: subjectCode,
          date: dateStr,
          startTime: "09:30",
          endTime: "12:30",
        }));
      }
    });

    if (extractedExams.length > 0) {
      setExams((prev) => [...prev, ...extractedExams]);
      setUploadStatus(`Successfully imported ${extractedExams.length} examinations!`);
    } else {
      setUploadStatus("No valid exam subjects or codes found in the uploaded file.");
    }
  };

  const searchResults = portalQuery.trim() ? searchPortal(portalQuery, {
    students: readList("college-seating-students"),
    rooms: localStorage.getItem("college-seating-rooms") === null
      ? DEFAULT_CLASSROOMS : readList("college-seating-rooms"),
    groups, exams: availableExams, options, plans: readList(ALLOCATIONS_KEY)
  }, scheduleKey) : [];

  const openSearchResult = (result) => {
    const target = result.target;
    resetScheduleView();
    setPortalQuery("");
    setPortalOpen(false);
    setPortalTarget(null);
    setNavigationVersion((n) => n + 1);

    if (target.type === "module") {
      setPage(target.page);
    } else if (target.type === "student") {
      setPortalTarget(target);
      setPage("students");
    } else if (target.type === "room") {
      setPortalTarget(target);
      setPage("classrooms");
    } else if (target.type === "option") {
      if (target.examType) setExamType(target.examType);
      if (target.revision) setRevision(target.revision);
      setPage("exam");
    } else if (target.type === "group" || target.type === "schedule") {
      const id = target.type === "group" ? target.id : target.groupId;
      const group = groups.find((item) => item.id === id);
      if (group) {
        setExamType(group.examType || "Diploma");
        setRevision(group.revision);
      }
      setGroupId(id);
      setExam(emptySchedule());
      setEditIndex(null);
      setUploadStatus("");
      if (target.type === "schedule") {
        setPortalTarget(target);
        setSelectedScheduleKey(target.key);
        setScheduleView("detail");
      }
      setPage("timetable");
    }
  };

  const openSchedule = (item) => {
    setSelectedScheduleKey(scheduleKey(item));
    setScheduleView("detail");
    window.scrollTo({ top: 0, behavior: "smooth" });
  };
  const selectedSchedule = scopedExams.find(({ item }) => scheduleKey(item) === selectedScheduleKey);
  const visibleSchedules = scopedExams.filter(({ item }) =>
    [item.subject, item.subjectCode, item.date, item.startTime, item.endTime]
      .some((value) => String(value ?? "").toLowerCase().includes(scheduleSearch.trim().toLowerCase()))
  );
  const backToSchedules = () => {
    setEditIndex(null);
    setExam(emptySchedule());
    setSelectedScheduleKey("");
    setPortalTarget(null);
    setScheduleView("directory");
  };
  const openScheduleForm = () => {
    setExam(emptySchedule());
    setEditIndex(null);
    setSelectedScheduleKey("");
    setScheduleView("form");
  };

  // Helper to render the active page content
  const renderPageContent = () => {
    if (page === "exam") {
      return <DiplomaExams key={navigationVersion} initialRevision={options.schemes.includes(revision) ? revision : ""}
        initialType={options.types.includes(examType) ? examType : ""}
        options={options} onAdd={addOption} onEdit={editOption} onDelete={deleteOption}
        onBack={() => navigate("dashboard")}
        onContinue={(type, scheme) => { setExamType(type); setRevision(scheme); navigate("exam-types"); }} />;
    }
    if (page === "exam-types") {
      return <ExamTypes examType={examType} revision={revision} groups={groups.filter((g) => g.revision === revision && (g.examType || "Diploma") === examType)}
        onSave={saveGroup} onDelete={deleteGroup} onOpen={openGroup} onBack={() => navigate("exam")}
        hasLegacy={exams.some((item) => !item.groupId)} onLegacy={() => openGroup("legacy")} />;
    }
    if (page === "timetable") {
      return (
        <div className="dashboard">
          <button className="back-btn" onClick={() => navigate("exam-types")}>
            <ArrowLeft size={16} /> Back to Examination Type
          </button>

          <div className="page-header-block">
            <h1 className="page-header-title">Examination Management</h1>
            <p className="page-header-subtitle">{activeGroup ? `${activeGroup.examType || "Diploma"} · Scheme ${activeGroup.revision} · ${activeGroup.title}${activeGroup.code ? " · " + activeGroup.code : ""}` : "Previously saved schedules"}</p>
            <div className="title-accent-bar" />
          </div>

          {scheduleView !== "directory" && (
            <button className="back-btn" onClick={backToSchedules} style={{ marginBottom: 16 }}>
              <ArrowLeft size={16} /> Back to Schedule Directory
            </button>
          )}

          {scheduleView === "directory" && (
            <div className="form-card" style={{ maxWidth: "100%", width: "100%", boxSizing: "border-box" }}>
              <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", flexWrap: "wrap", gap: 12, marginBottom: 20 }}>
                <div>
                  <div className="form-card-header" style={{ marginBottom: 8 }}>
                    <BookOpen size={22} color="#166534" /><h2>Examination Schedule Directory</h2>
                  </div>
                  <p style={{ margin: 0 }}>Total schedules: <strong>{scopedExams.length}</strong></p>
                </div>
                <div style={{ display: "flex", flexWrap: "wrap", gap: 8 }}>
                  <button className="save-btn" onClick={openScheduleForm}><Plus size={18} /> ADD EXAM</button>
                  <button className="clear-btn" onClick={() => { setUploadStatus(""); setScheduleView("import"); }}><FileUp size={18} /> CHOOSE</button>
                  {scopedExams.length > 0 && <button className="delete-btn" onClick={clearAllExams}><Trash2 size={15} /> Clear All</button>}
                </div>
              </div>
              <label htmlFor="schedule-search">Search Examination Schedules</label>
              <div style={{ display: "flex", alignItems: "center", gap: 10, marginBottom: 15 }}>
                <Search size={20} color="#166534" />
                <input type="text" id="schedule-search" value={scheduleSearch} onChange={(e) => setScheduleSearch(e.target.value)}
                  placeholder="Search by subject, code, date or time" style={{ flex: 1, minWidth: 0, margin: 0 }} />
                {scheduleSearch && <button className="clear-btn" onClick={() => setScheduleSearch("")}>CLEAR</button>}
              </div>
              <p style={{ color: "#64748b", fontSize: 13 }}>Showing {visibleSchedules.length} of {scopedExams.length} schedules</p>
              <div className="table-container" style={{ overflowX: "auto" }}>
                <table className="enterprise-table" style={{ minWidth: 700 }}>
                  <thead><tr><th>Subject Title</th><th>Subject Code</th><th>Exam Date</th><th>Time</th><th>Actions</th></tr></thead>
                  <tbody>
                    {visibleSchedules.map(({ item, index }) => (
                      <tr key={index}>
                        <td><strong>{item.subject}</strong></td><td><code>{item.subjectCode}</code></td>
                        <td>{item.date}</td><td>{item.startTime} – {item.endTime}</td>
                        <td><div style={{ display: "flex", flexWrap: "wrap", alignItems: "center", gap: 8 }}>
                          <button className="save-btn" onClick={() => openSchedule(item)}><Search size={14} /> OPEN</button>
                          <button className="edit-btn" onClick={() => editExamHandler(index)}><Edit3 size={14} /> EDIT</button>
                          <button className="delete-btn" onClick={() => deleteExamHandler(index)}><Trash2 size={14} /> DELETE</button>
                        </div></td>
                      </tr>
                    ))}
                    {!visibleSchedules.length && <tr><td colSpan={5} style={{ textAlign: "center", padding: 24 }}>{scopedExams.length ? "No matching schedules found." : "No schedules added yet. Click ADD EXAM or CHOOSE."}</td></tr>}
                  </tbody>
                </table>
              </div>
            </div>
          )}

          {scheduleView === "detail" && (selectedSchedule ? (
            <div className="form-card">
              <div className="form-card-header"><BookOpen size={24} color="#166534" /><h2>Examination Schedule Details</h2></div>
              <table className="enterprise-table"><tbody>
                <tr><th>Subject Title</th><td>{selectedSchedule.item.subject}</td></tr>
                <tr><th>Subject Code</th><td>{selectedSchedule.item.subjectCode}</td></tr>
                <tr><th>Exam Date</th><td>{selectedSchedule.item.date}</td></tr>
                <tr><th>Start Time</th><td>{selectedSchedule.item.startTime}</td></tr>
                <tr><th>End Time</th><td>{selectedSchedule.item.endTime}</td></tr>
              </tbody></table>
              <div style={{ display: "flex", flexWrap: "wrap", gap: 10, marginTop: 24 }}>
                <button className="edit-btn" onClick={() => editExamHandler(selectedSchedule.index)}><Edit3 size={14} /> EDIT</button>
                <button className="delete-btn" onClick={() => { deleteExamHandler(selectedSchedule.index); }}><Trash2 size={14} /> DELETE</button>
              </div>
            </div>
          ) : <div className="form-card">This schedule is no longer available.</div>)}

          {scheduleView === "import" && (
            <div>
          {/* Bulk Exam Timetable Upload Box */}
          <div className="form-card drag-drop-card" style={{ marginBottom: "24px" }}>
            <div className="upload-icon-box">
              <FileUp size={28} />
            </div>
            <h2>Choose Timetable (PDF / CSV File)</h2>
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
              <FileUp size={18} /> CHOOSE SCHEDULE FILE
            </label>

            {uploadStatus && (
              <p style={{ marginTop: "14px", fontWeight: "600", color: uploadStatus.includes("Successfully") ? "#166534" : "#DC2626" }}>
                {uploadStatus}
              </p>
            )}
            <button className="clear-btn" style={{ marginTop: 18 }} onClick={backToSchedules}>BACK TO SCHEDULES</button>
          </div>

            </div>
          )}

          {scheduleView === "form" && (
            <div>
          {/* Manual Exam Form */}
          <div className="form-card">
            <div className="form-card-header">
              <BookOpen size={22} color="#166534" />
              <h2>{editIndex !== null ? "Edit Examination" : "Single Examination Form"}</h2>
            </div>

            <form onSubmit={saveExam}>
              <label>Subject Title</label>
              <input
                type="text"
                name="subject"
                placeholder="Example: Data Structures & Algorithms"
                value={exam.subject}
                onChange={handleChange}
                required
              />

              <label>Subject Code</label>
              <input
                type="text"
                name="subjectCode"
                placeholder="Example: CST301"
                value={exam.subjectCode}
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
                <button type="button" className="clear-btn" onClick={backToSchedules}>CANCEL</button>
              </div>
            </form>
          </div>

            </div>
          )}
        </div>
      );
    }

    if (page === "students") {
      return (
        <div className="dashboard">
          <button className="back-btn" onClick={() => navigate("dashboard")}>
            <ArrowLeft size={16} /> Back to Dashboard
          </button>
          <Students key={navigationVersion} initialPRN={portalTarget?.type === "student" ? portalTarget.prn : ""} />
        </div>
      );
    }

    if (page === "classrooms") {
      return (
        <div className="dashboard">
          <button className="back-btn" onClick={() => navigate("dashboard")}>
            <ArrowLeft size={16} /> Back to Dashboard
          </button>
          <Classrooms key={navigationVersion} initialRoom={portalTarget?.type === "room" ? portalTarget.room : ""} />
        </div>
      );
    }

    if (page === "seating") {
      return (
        <div className="dashboard">
          <button className="back-btn" onClick={() => navigate("dashboard")}>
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
          <div className="card" onClick={() => navigate("exam")}>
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

          <div className="card" onClick={() => navigate("students")}>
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

          <div className="card" onClick={() => navigate("classrooms")}>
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

          <div className="card" onClick={() => navigate("seating")}>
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
            onClick={() => navigate("dashboard")}
          >
            <span className="item-icon"><LayoutDashboard size={20} /></span>
            <span>Dashboard</span>
          </button>
          <button
            className={`sidebar-item ${(["exam", "exam-types", "timetable"].includes(page)) ? "active" : ""}`}
            onClick={() => navigate("exam")}
          >
            <span className="item-icon"><BookOpen size={20} /></span>
            <span>Examinations</span>
          </button>
          <button
            className={`sidebar-item ${page === "students" ? "active" : ""}`}
            onClick={() => navigate("students")}
          >
            <span className="item-icon"><Users size={20} /></span>
            <span>Students</span>
          </button>
          <button
            className={`sidebar-item ${page === "classrooms" ? "active" : ""}`}
            onClick={() => navigate("classrooms")}
          >
            <span className="item-icon"><School size={20} /></span>
            <span>Classrooms</span>
          </button>
          <button
            className={`sidebar-item ${page === "seating" ? "active" : ""}`}
            onClick={() => navigate("seating")}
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
              {page === "exam" && "Examination Selection"}
              {page === "exam-types" && "Examination Type"}
              {page === "timetable" && "Examination Management"}
              {page === "students" && "Student Records Directory"}
              {page === "classrooms" && "Classroom Configuration"}
              {page === "seating" && "Seating Arrangement Matrix"}
            </h2>
          </div>

          <div className="topbar-right">
            <div className="topbar-search" onBlur={(e) => {
              if (!e.currentTarget.contains(e.relatedTarget)) setPortalOpen(false);
            }}>
              <span className="search-icon"><Search size={16} /></span>
              <input type="text" aria-label="Search portal" placeholder="Search portal..." value={portalQuery}
                onFocus={() => setPortalOpen(true)}
                onChange={(e) => { setPortalQuery(e.target.value); setPortalOpen(true); }}
                onKeyDown={(e) => {
                  if (e.key === "Escape") setPortalOpen(false);
                  if (e.key === "Enter" && searchResults.length) { e.preventDefault(); openSearchResult(searchResults[0]); }
                }} />
              {portalOpen && portalQuery.trim() && (
                <div style={{ position: "absolute", top: "calc(100% + 10px)", right: 0, width: "min(420px, 85vw)", maxHeight: 420, overflowY: "auto", background: "#fff", border: "1px solid #dce8de", borderRadius: 14, boxShadow: "0 12px 32px #163d2426", zIndex: 100, padding: 8, color: "#1f2937" }}>
                  <p style={{ padding: "8px 12px", margin: 0, color: "#64748b", fontSize: 12 }}>
                    {searchResults.length ? searchResults.length + " matching results (up to 30)" : "No matching records found"}
                  </p>
                  {searchResults.map((result, index) => (
                    <button key={index} type="button" onClick={() => openSearchResult(result)}
                      style={{ display: "block", width: "100%", textAlign: "left", background: "#f7faf7", color: "#1f2937", border: "1px solid #e5eee7", borderRadius: 8, padding: "10px 12px", margin: "4px 0", cursor: "pointer" }}>
                      <span style={{ display: "block", color: "#166534", fontSize: 11, fontWeight: 700 }}>{result.kind}</span>
                      <strong style={{ display: "block", fontSize: 14 }}>{result.title}</strong>
                      <span style={{ display: "block", fontSize: 12, color: "#526359", overflowWrap: "anywhere" }}>{result.subtitle}</span>
                    </button>
                  ))}
                </div>
              )}
            </div>

            <button className="icon-button" title="Notifications">
              <Bell size={18} />
              <span className="notification-badge" />
            </button>

            <div className="profile-button">
              <div className="profile-avatar">AD</div>
              <span title={user.username}>Administrator</span>
            </div>
            <button className="clear-btn" type="button" title="Sign out" onClick={onLogout}>
              <LogOut size={16} /> Logout
            </button>
          </div>
        </header>

        {renderPageContent()}
      </div>
    </div>
  );
}

export default function ProtectedApp() {
  return <AdminLogin>{({ user, onLogout }) => <App user={user} onLogout={onLogout} />}</AdminLogin>;
}