import { useEffect, useState } from "react";
import { Armchair, BookOpen, Calendar, LogOut, UserCheck } from "lucide-react";
import {
  findStudent, getStudentAllocations, columnLabel, seatLabel
} from "../utils/studentSeating";

const styles = `
  .sp-shell { min-height:100vh; background:#eef5f0; color:#1f2937; padding:16px 24px; box-sizing:border-box; }
  .sp-shell * { box-sizing:border-box; }
  .sp-container { max-width:1500px; margin:0 auto; }
  .sp-header { display:flex; align-items:center; justify-content:space-between; gap:12px; margin-bottom:16px; flex-wrap:wrap; }
  .sp-header h1 { font-size:25px; margin:0; color:#166534; }
  .sp-header p { margin:2px 0 0; color:#526359; font-size:13px; }
  .sp-layout { display:grid; grid-template-columns:220px minmax(0,1fr); gap:16px; align-items:start; }
  .sp-card { background:#fff; border:1px solid #dce8de; border-radius:15px; padding:16px; min-width:0; box-shadow:0 4px 12px rgba(22,101,52,.04); }
  .sp-profile h2 { margin:10px 0 12px; color:#166534; font-size:18px; overflow-wrap:anywhere; }
  .sp-profile dl { margin:0; display:grid; gap:11px; }
  .sp-profile dt { font-size:11px; color:#64748b; font-weight:600; text-transform:uppercase; }
  .sp-profile dd { font-size:13px; font-weight:600; margin:2px 0 0; overflow-wrap:anywhere; }
  .sp-main { min-width:0; }
  .sp-toolbar { display:flex; justify-content:space-between; align-items:center; gap:10px; margin-bottom:12px; flex-wrap:wrap; }
  .sp-toolbar h2 { color:#166534; font-size:19px; margin:0; }
  .sp-select { width:100%; padding:9px 12px; border:1px solid #c9dfcc; color:#1f2937; background:white; font-size:14px; border-radius:9px; margin-bottom:12px; }
  .sp-seating { display:grid; grid-template-columns:minmax(230px, .8fr) minmax(0, 1.2fr); gap:12px; align-items:start; }
  .sp-card-title { margin:0 0 10px; display:flex; align-items:center; gap:8px; font-size:16px; color:#166534; }
  .sp-exam-name { font-size:16px; line-height:1.3; margin:0 0 8px; overflow-wrap:anywhere; }
  .sp-detail-list { margin:0; display:grid; gap:6px; font-size:13px; }
  .sp-detail-list p { margin:0; overflow-wrap:anywhere; }
  .sp-seat-details { display:grid; grid-template-columns:repeat(2,minmax(0,1fr)); gap:8px; margin-top:14px; }
  .sp-seat-item { background:#e8f5eb; border:1px solid #bbdfc4; padding:9px; border-radius:9px; text-align:center; color:#166534; }
  .sp-seat-item span { font-size:11px; display:block; }
  .sp-seat-item strong { font-size:21px; line-height:1.2; overflow-wrap:anywhere; display:block; }
  .sp-map-frame { background:#f7faf7; border:1px solid #dce8de; border-radius:10px; padding:6px; display:flex; justify-content:center; align-items:center; min-width:0; }
  .sp-map-svg { display:block; width:100%; height:clamp(180px,47vh,440px); }
  .sp-legend { display:flex; flex-wrap:wrap; gap:8px 12px; font-size:11px; color:#526359; margin-top:9px; }
  .sp-legend span { display:inline-flex; align-items:center; gap:5px; }
  .sp-legend i { width:12px; height:12px; border-radius:3px; display:inline-block; border:1px solid #94a3b8; }
  .sp-footnote { color:#64748b; font-size:11px; margin:12px 0 0; }
  @media(max-width:1000px) {
    .sp-layout { grid-template-columns:180px minmax(0,1fr); gap:12px; }
    .sp-seating { grid-template-columns:minmax(190px,.85fr) minmax(0,1.15fr); }
    .sp-card { padding:12px; }
  }
  @media(max-width:760px) {
    .sp-shell { padding:12px; }
    .sp-layout { display:flex; flex-direction:column; }
    .sp-main { width:100%; order:0; }
    .sp-profile { width:100%; order:1; }
    .sp-profile dl { grid-template-columns:repeat(2,minmax(0,1fr)); }
    .sp-seating { grid-template-columns:1fr; }
    .sp-map-svg { height:clamp(220px,48vh,420px); }
  }
`;

function ClassroomMap({ allocation }) {
  const rows = allocation.roomMap?.rows;
  if (!Array.isArray(rows) || !rows.length) {
    return <p style={{ color:"#64748b", fontSize:13 }}>
      The classroom map will appear after the administrator republishes this seating plan.
    </p>;
  }

  // Draw a real-sized vector schematic and scale it to fit the available map panel.
  // Each row retains the exact number of seats per bench from the published plan.
  const seatWidth = 37, seatGap = 4, benchPad = 5, benchGap = 12;
  const rowHeight = 57, left = 35, top = 40;
  const benchWidth = (count) => benchPad * 2 + count * seatWidth + Math.max(0,count-1)*seatGap;
  const rowWidth = (row) => row.reduce((sum,count)=>sum+benchWidth(count),0) + Math.max(0,row.length-1)*benchGap;
  const width = Math.max(240, ...rows.map(rowWidth)) + left + 9;
  const height = top + rows.length * rowHeight + 7;

  return (
    <>
      <div className="sp-map-frame">
        <svg viewBox={`0 0 ${width} ${height}`} className="sp-map-svg" role="img"
          aria-label={`Classroom ${allocation.room}. Row ${allocation.row}, bench ${columnLabel(allocation.bench-1)}${allocation.row}, allocated seat highlighted in green.`}
          preserveAspectRatio="xMidYMid meet">
          <rect x={left} y="5" width={width-left-9} height="24" rx="5" fill="#d9e9dc" />
          <text x={(width+left-9)/2} y="21" textAnchor="middle" fontSize="10" fontWeight="700" fill="#166534">
            TEACHER / INVIGILATOR — FRONT
          </text>
          {rows.map((row, r) => {
            const y = top + r*rowHeight;
            let x = left;
            return <g key={r}>
              <text x="3" y={y+30} fontSize="10" fontWeight="700" fill="#166534">Row {r+1}</text>
              {row.map((count,b) => {
                const bx = x, bw = benchWidth(count);
                x += bw + benchGap;
                const ownBench = allocation.row === r+1 && allocation.bench === b+1;
                return <g key={b}>
                  <rect x={bx} y={y} width={bw} height="49" rx="5" fill={ownBench?"#dcfce7":"#fff"}
                    stroke={ownBench?"#16a34a":"#cbd5e1"} strokeWidth={ownBench?2:1}/>
                  <text x={bx+bw/2} y={y+11} fontSize="8" fontWeight="700" textAnchor="middle" fill="#166534">
                    Bench {columnLabel(b)}{r+1}
                  </text>
                  {Array.from({length:count},(_,i) => {
                    const sx=bx+benchPad+i*(seatWidth+seatGap);
                    const ownSeat=ownBench && allocation.seat===i+1;
                    const code=seatLabel(r,row,b,i);
                    return <g key={i}>
                      <title>{code}{ownSeat ? " — your seat" : ""}</title>
                      <rect x={sx} y={y+16} width={seatWidth} height="27" rx="4" fill={ownSeat?"#166534":"#e2e8f0"}/>
                      <text x={sx+seatWidth/2} y={y+33} textAnchor="middle" fontWeight="700" fontSize="10" fill={ownSeat?"white":"#334155"}>{code}</text>
                    </g>;
                  })}
                </g>;
              })}
            </g>;
          })}
        </svg>
      </div>
      <div className="sp-legend">
        <span><i style={{background:"#166534"}}/> Your allocated seat</span>
        <span><i style={{background:"#dcfce7",borderColor:"#16a34a"}}/> Your bench</span>
        <span><i style={{background:"#e2e8f0"}}/> Other seats</span>
      </div>
    </>
  );
}

export default function StudentPortal({ prn, onLogout }) {
  const [, setRefresh] = useState(0);
  const [selectedKey, setSelectedKey] = useState("");

  useEffect(() => {
    const update = () => setRefresh((previous) => previous + 1);
    window.addEventListener("storage", update);
    return () => window.removeEventListener("storage", update);
  }, []);

  const student = findStudent(prn);
  const allocations = student ? getStudentAllocations(prn) : [];
  const allocation = allocations.find((item) => item.key === selectedKey) || allocations[0];

  const exactSeat = allocation?.roomMap?.rows?.[allocation.row-1]
    ? seatLabel(allocation.row-1,allocation.roomMap.rows[allocation.row-1],allocation.bench-1,allocation.seat-1)
    : allocation?.seatLabel || allocation?.seat;

  return (
    <main className="sp-shell">
      <style>{styles}</style>
      <div className="sp-container">
        <header className="sp-header">
          <div style={{display:"flex",alignItems:"center",gap:10,color:"#166534"}}>
            <BookOpen size={28}/>
            <div><h1>Student Portal</h1><p>Examination Management</p></div>
          </div>
          <button className="clear-btn" onClick={onLogout}><LogOut size={16}/> LOGOUT</button>
        </header>

        {!student ? <section className="sp-card"><h2>Student record unavailable</h2><p>Please contact the administrator.</p></section> : (
          <div className="sp-layout">
            <aside className="sp-card sp-profile">
              <UserCheck size={28} color="#166534"/>
              <h2>{student.name}</h2>
              <dl>
                <div><dt>PRN</dt><dd>{student.prn}</dd></div>
                <div><dt>Department</dt><dd>{student.department || "—"}</dd></div>
                <div><dt>Class / Year</dt><dd>{student.year || "—"}</dd></div>
              </dl>
              <div style={{marginTop:16,fontSize:12,color:"#64748b"}}>{allocations.length} published examination(s)</div>
            </aside>

            <section className="sp-main">
              <div className="sp-toolbar">
                <h2>My Examination Seating</h2>
                <button className="clear-btn" onClick={()=>setRefresh((previous)=>previous+1)}>Refresh</button>
              </div>

              {!allocation ? (
                <div className="sp-card">
                  <Armchair size={30} color="#166534"/>
                  <h2 style={{fontSize:18}}>No seating allocation published yet</h2>
                  <p>Check again after your administrator publishes the examination seating plan.</p>
                </div>
              ) : (
                <>
                  <label htmlFor="sp-exam-select" style={{fontSize:12,fontWeight:600,color:"#526359",display:"block",marginBottom:4}}>Select Examination</label>
                  <select id="sp-exam-select" className="sp-select" value={allocation.key} onChange={(e)=>setSelectedKey(e.target.value)}>
                    {allocations.map((item)=><option key={item.key} value={item.key}>
                      {item.exam.date} · {item.exam.subject || item.exam.name} · {item.exam.startTime}
                    </option>)}
                  </select>
                  <div className="sp-seating">
                    <section className="sp-card">
                      <h2 className="sp-card-title"><Calendar size={20}/> Seating Allocation</h2>
                      <h3 className="sp-exam-name">{allocation.exam.name || "Examination"}</h3>
                      <div className="sp-detail-list">
                        <p><strong>Subject:</strong> {allocation.exam.subject} ({allocation.exam.subjectCode || "—"})</p>
                        {allocation.exam.revision && <p><strong>Scheme:</strong> {allocation.exam.revision}</p>}
                        {allocation.exam.parentExamCode && <p><strong>Exam Code:</strong> {allocation.exam.parentExamCode}</p>}
                        <p><strong>Date:</strong> {allocation.exam.date || "—"}</p>
                        <p><strong>Time:</strong> {allocation.exam.startTime || "—"} – {allocation.exam.endTime || "—"}</p>
                      </div>
                      <div className="sp-seat-details">
                        {[["Room / Hall",allocation.room],["Row",allocation.row],["Bench",columnLabel(allocation.bench-1)+allocation.row],["Seat",exactSeat]].map(([label,value])=>(
                          <div className="sp-seat-item" key={label}><span>{label}</span><strong>{value}</strong></div>
                        ))}
                      </div>
                      <div style={{fontSize:12,color:"#166534",fontWeight:700,marginTop:12}}>✓ Seating allocated</div>
                    </section>
                    <section className="sp-card">
                      <h2 className="sp-card-title"><Armchair size={20}/> Classroom {allocation.room} — Seating Map</h2>
                      <ClassroomMap allocation={allocation}/>
                    </section>
                  </div>
                </>
              )}
            </section>
          </div>
        )}
        <p className="sp-footnote">College project demo · Records are stored in this browser only.</p>
      </div>
    </main>
  );
}
