import { useState } from "react";
import { ArrowLeft, ArrowRight, BookOpen, Edit3, Plus, Trash2 } from "lucide-react";

export default function ExamTypes({ examType, revision, groups, onSave, onDelete, onOpen, onBack, hasLegacy, onLegacy }) {
  const [form, setForm] = useState(null);
  const [notice, setNotice] = useState("");
  const [error, setError] = useState("");

  const start = (type) => {
    setNotice("");
    setError("");
    setForm({ type, title: "", code: "" });
  };

  const save = (e) => {
    e.preventDefault();
    if (!form) return;
    setError("");
    const title = String(form.title ?? "").trim();
    const code = String(form.code ?? "").trim();

    if (!title || (form.type === "semester" && !code)) {
      setError("Enter the required examination details.");
      return;
    }

    const duplicate = groups.some((g) => g.id !== form.id && g.type === form.type &&
      (form.type === "series"
        ? String(g.title ?? "").trim().toLowerCase() === title.toLowerCase()
        : String(g.code ?? "").trim().toLowerCase() === code.toLowerCase()));
    if (duplicate) {
      setError("An examination with this " + (form.type === "series" ? "title" : "code") + " already exists for the selected revision.");
      return;
    }

    try {
      const saved = onSave({ ...form, title, code: form.type === "series" ? "" : code, revision });
      if (saved === false) {
        setError("Unable to save the examination. Check that a valid examination type and revision are selected.");
        return;
      }
      setForm(null);
      setNotice(form.id ? "Examination updated successfully." : "Examination added successfully.");
    } catch (err) {
      setError("Unable to save the examination: " + (err?.message || "Unknown error"));
    }
  };

  return (
    <div className="dashboard">
      <button className="back-btn" onClick={onBack}><ArrowLeft size={16} /> Back to Examination Selection</button>
      <div className="page-header-block">
        <h1 className="page-header-title">Examination Type</h1>
        <p className="page-header-subtitle">{examType} · Scheme {revision}</p>
        <div className="title-accent-bar" />
      </div>
      {notice && <p role="status" style={{ color: "#166534", fontWeight: 600, marginBottom: 16 }}>{notice}</p>}
      {["series", "semester"].map((type) => {
        const title = type === "series" ? "Series Examination" : "Semester Examination";
        const records = groups.filter((g) => g.type === type);
        return (
          <div className="form-card" key={type}>
            <div className="diploma-toolbar">
              <h2>{title}</h2>
              <button type="button" className="save-btn" onClick={() => start(type)}><Plus size={18} /> ADD</button>
            </div>
            {form?.type === type && (
              <form onSubmit={save} style={{ marginBottom: 24 }}>
                <div className="form-card-header">
                  <BookOpen size={20} /><h2>{form.id ? "Edit" : "Add"} {title}</h2>
                </div>
                {type === "series" ? (
                  <>
                    <label htmlFor="series-name">Series Examination Title</label>
                    <input id="series-name" type="text" autoFocus required value={form.title}
                      placeholder="Enter any series examination title"
                      onChange={(e) => { setError(""); setForm({ ...form, title: e.target.value }); }} />
                  </>
                ) : (
                  <>
                    <label htmlFor="semester-title">Examination Title</label>
                    <input id="semester-title" type="text" required value={form.title} placeholder="Diploma Examination November 2026" onChange={(e) => setForm({ ...form, title: e.target.value })} />
                    <label htmlFor="semester-code">Examination Code</label>
                    <input id="semester-code" type="text" required value={form.code} placeholder="2026-12" onChange={(e) => setForm({ ...form, code: e.target.value })} />
                  </>
                )}
                {error && <p role="alert" style={{ color: "#b91c1c", fontWeight: 600 }}>{error}</p>}
                <div className="diploma-actions" style={{ marginTop: 16 }}>
                  <button type="submit" className="save-btn">SAVE</button>
                  <button type="button" className="clear-btn" onClick={() => { setForm(null); setError(""); }}>CANCEL</button>
                </div>
              </form>
            )}
            {records.length === 0 ? <p>No examinations added yet. Click ADD to create one.</p> : (
              <div className="table-container" style={{ overflowX: "auto" }}>
                <table className="enterprise-table">
                  <thead><tr><th>Examination Title</th>{type === "semester" && <th>Code</th>}<th>Actions</th></tr></thead>
                  <tbody>{records.map((record) => (
                    <tr key={record.id}>
                      <td>{record.title}</td>
                      {type === "semester" && <td>{record.code}</td>}
                      <td><div className="diploma-actions" style={{ flexWrap: "wrap" }}>
                        <button className="save-btn" onClick={() => onOpen(record.id)}>OPEN <ArrowRight size={15} /></button>
                        <button className="edit-btn" onClick={() => { setNotice(""); setError(""); setForm({ ...record, code: record.code || "" }); }}><Edit3 size={15} /> EDIT</button>
                        <button className="delete-btn" onClick={() => { if (onDelete(record.id) && form?.id === record.id) setForm(null); }}><Trash2 size={15} /> DELETE</button>
                      </div></td>
                    </tr>
                  ))}</tbody>
                </table>
              </div>
            )}
          </div>
        );
      })}
      {hasLegacy && <div className="form-card">
        <h2>Previously saved schedules</h2>
        <p>Schedules created before this update are kept separately so no existing records are lost.</p>
        <button className="save-btn" onClick={onLegacy}>OPEN PREVIOUS SCHEDULES</button>
      </div>}
    </div>
  );
}
