import { useState } from "react";
import { ArrowLeft, ArrowRight, BookOpen, Plus, Edit3, Trash2 } from "lucide-react";

export default function DiplomaExams({
  onBack, onContinue, initialRevision = "", initialType = "",
  options, onAdd, onEdit, onDelete
}) {
  const [examType, setExamType] = useState(initialType);
  const [revision, setRevision] = useState(initialRevision);
  const [editor, setEditor] = useState(null);
  const [value, setValue] = useState("");

  const start = (kind, action, current = "") => {
    setEditor({ kind, action, current });
    setValue(action === "edit" ? current : "");
  };

  const save = (e) => {
    e.preventDefault();
    const next = value.trim();
    if (!next) return;
    const success = editor.action === "edit"
      ? onEdit(editor.kind, editor.current, next)
      : onAdd(editor.kind, next);
    if (!success) return;
    if (editor.kind === "types") setExamType(next);
    else setRevision(next);
    setEditor(null);
  };

  const remove = (kind, selected, setSelected) => {
    if (onDelete(kind, selected)) {
      setSelected("");
      setEditor(null);
    }
  };

  const renderField = (kind, title, selected, setSelected) => (
    <div style={{ marginBottom: 20 }}>
      <label htmlFor={kind}>{title}</label>
      <select id={kind} value={selected} required onChange={(e) => setSelected(e.target.value)}>
        <option value="">-- Select {title} --</option>
        {options[kind].map((item) => <option key={item} value={item}>{item}</option>)}
      </select>
      <div className="diploma-actions" style={{ marginTop: 10, flexWrap: "wrap" }}>
        <button type="button" className="save-btn" onClick={() => start(kind, "add")}>
          <Plus size={16} /> ADD
        </button>
        <button type="button" className="edit-btn" disabled={!selected} onClick={() => start(kind, "edit", selected)}>
          <Edit3 size={16} /> EDIT
        </button>
        <button type="button" className="delete-btn" disabled={!selected} onClick={() => remove(kind, selected, setSelected)}>
          <Trash2 size={16} /> DELETE
        </button>
      </div>
    </div>
  );

  return (
    <div className="dashboard">
      <button className="back-btn" onClick={onBack}><ArrowLeft size={16} /> Back to Dashboard</button>
      <div className="page-header-block">
        <h1 className="page-header-title">Examinations</h1>
        <p className="page-header-subtitle">Select examination type and scheme</p>
        <div className="title-accent-bar" />
      </div>
      <div className="form-card">
        <div className="form-card-header">
          <BookOpen size={22} color="#166534" /><h2>Examination Selection</h2>
        </div>
        <form onSubmit={(e) => { e.preventDefault(); onContinue(examType, revision); }}>
          {renderField("types", "Examination Type", examType, setExamType)}
          {renderField("schemes", "Scheme / Revision", revision, setRevision)}
          <button type="submit" className="save-btn" disabled={!examType || !revision || !!editor}>
            CONTINUE <ArrowRight size={18} />
          </button>
        </form>
      </div>
      {editor && (
        <div className="form-card">
          <h2>{editor.action === "edit" ? "Edit" : "Add"} {editor.kind === "types" ? "Examination Type" : "Scheme"}</h2>
          <form onSubmit={save}>
            <label htmlFor="option-value">Name</label>
            <input id="option-value" type="text" autoFocus required value={value} onChange={(e) => setValue(e.target.value)}
              placeholder={editor.kind === "types" ? "Enter examination type" : "Enter scheme (e.g. 2028)"} />
            <div className="diploma-actions" style={{ marginTop: 16 }}>
              <button type="submit" className="save-btn">SAVE</button>
              <button type="button" className="clear-btn" onClick={() => setEditor(null)}>CANCEL</button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
}
