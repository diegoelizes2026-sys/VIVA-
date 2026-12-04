"use client";
import { useEffect, useMemo, useRef, useState } from "react";
import { Download, Eye, EyeOff, FileText, Image as ImageIcon, Paperclip, Trash2, Upload } from "lucide-react";
import { createClient } from "@/lib/supabase/client";

type PtFile = { id: string; name: string; path: string; mime: string | null; size_bytes: number | null; shared_with_student: boolean; created_at: string };
const BUCKET = "viva-pt-files";
const TYPES = ["application/pdf", "image/jpeg", "image/png", "image/webp", "application/vnd.openxmlformats-officedocument.wordprocessingml.document", "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet"];
const size = (b: number | null) => (!b ? "" : b < 1024 * 1024 ? `${Math.max(1, Math.round(b / 1024))} KB` : `${(b / 1024 / 1024).toFixed(1).replace(".", ",")} MB`);
const safeName = (n: string) => n.normalize("NFD").replace(/[̀-ͯ]/g, "").replace(/[^A-Za-z0-9._-]+/g, "-").replace(/-+/g, "-").slice(-80) || "arquivo";

/**
 * Documentos do aluno (atestados, exames, contratos, planilhas). Privados no Storage:
 * o personal decide, arquivo por arquivo, se o aluno também pode ver.
 */
export default function StudentFiles({ linkId, trainer }: { linkId: string; trainer: boolean }) {
  const sb = useMemo(() => createClient(), []);
  const [files, setFiles] = useState<PtFile[] | null>(null);
  const [busy, setBusy] = useState(false); const [err, setErr] = useState("");
  const [share, setShare] = useState(false);
  const input = useRef<HTMLInputElement>(null);

  const load = () => sb.from("viva_pt_student_files").select("id,name,path,mime,size_bytes,shared_with_student,created_at").eq("student_link_id", linkId).order("created_at", { ascending: false })
    .then(({ data, error }) => { if (error) console.error("VIVA pt files", error); setFiles((data ?? []) as PtFile[]); });
  useEffect(() => { load(); }, [linkId]); // eslint-disable-line react-hooks/exhaustive-deps

  async function upload(list: FileList | null) {
    const file = list?.[0]; if (!file) return;
    setErr("");
    if (!TYPES.includes(file.type)) { setErr("Envie PDF, foto (JPG, PNG, WebP), Word (.docx) ou Excel (.xlsx)."); return; }
    if (file.size > 10 * 1024 * 1024) { setErr("O arquivo pode ter até 10 MB."); return; }
    setBusy(true);
    const { data: { user } } = await sb.auth.getUser();
    if (!user) { setBusy(false); setErr("Sua sessão expirou. Entre de novo."); return; }
    const path = `${user.id}/${linkId}/${crypto.randomUUID()}-${safeName(file.name)}`;
    const up = await sb.storage.from(BUCKET).upload(path, file, { contentType: file.type, upsert: false });
    if (up.error) { console.error("VIVA pt file upload", up.error); setBusy(false); setErr("Não consegui enviar o arquivo. Tente de novo."); return; }
    const { error } = await sb.from("viva_pt_student_files").insert({ student_link_id: linkId, name: file.name.slice(0, 120), path, mime: file.type, size_bytes: file.size, shared_with_student: share });
    if (error) { console.error("VIVA pt file row", error); await sb.storage.from(BUCKET).remove([path]); setErr("Não consegui salvar o arquivo. Tente de novo."); }
    setBusy(false); if (input.current) input.current.value = ""; load();
  }
  async function open(f: PtFile) {
    const { data, error } = await sb.storage.from(BUCKET).createSignedUrl(f.path, 120);
    if (error || !data) { alert("Não consegui abrir o arquivo agora."); return; }
    window.open(data.signedUrl, "_blank", "noopener");
  }
  async function toggle(f: PtFile) {
    const { error } = await sb.from("viva_pt_student_files").update({ shared_with_student: !f.shared_with_student }).eq("id", f.id);
    if (!error) setFiles(l => (l ?? []).map(x => (x.id === f.id ? { ...x, shared_with_student: !f.shared_with_student } : x)));
  }
  async function remove(f: PtFile) {
    if (!confirm(`Apagar "${f.name}"?`)) return;
    const { error } = await sb.from("viva_pt_student_files").delete().eq("id", f.id);
    if (error) { alert("Não consegui apagar."); return; }
    await sb.storage.from(BUCKET).remove([f.path]);
    setFiles(l => (l ?? []).filter(x => x.id !== f.id));
  }

  if (!trainer && files && files.length === 0) return null;
  return <section className="pp-card">
    <div className="pp-card-head"><h2><Paperclip size={18} aria-hidden /> Documentos</h2>{files && <span className="pp-muted">{files.length}</span>}</div>
    {trainer && <>
      <p className="pp-muted">Atestados, exames, contratos e planilhas. Ficam guardados com segurança; o aluno só vê os que você marcar como visíveis.</p>
      <div className="pp-files-up">
        <label className="pp-lib-check"><input type="checkbox" checked={share} onChange={e => setShare(e.target.checked)} /> O aluno também pode ver</label>
        <button type="button" className="pp-btn sm" disabled={busy} onClick={() => input.current?.click()}><Upload size={16} aria-hidden />{busy ? "Enviando…" : "Enviar arquivo"}</button>
        <input ref={input} type="file" hidden accept={TYPES.join(",")} onChange={e => upload(e.target.files)} />
      </div>
      {err && <p className="pp-error" role="alert">{err}</p>}
    </>}
    {!files ? <p className="pp-muted">Carregando…</p> : files.length === 0 ? <p className="pp-muted">Nenhum documento ainda.</p> :
      <ul className="pp-files">{files.map(f => <li key={f.id}>
        <span className="pp-gi t-blue">{f.mime?.startsWith("image/") ? <ImageIcon size={20} aria-hidden /> : <FileText size={20} aria-hidden />}</span>
        <span className="pp-files-name"><b>{f.name}</b><small>{new Date(f.created_at).toLocaleDateString("pt-BR")}{f.size_bytes ? ` · ${size(f.size_bytes)}` : ""}{trainer ? (f.shared_with_student ? " · visível para o aluno" : " · só você vê") : ""}</small></span>
        <span className="pp-files-btns">
          <button type="button" className="pp-icon-btn" onClick={() => open(f)} aria-label={`Abrir ${f.name}`}><Download size={18} /></button>
          {trainer && <button type="button" className="pp-icon-btn" onClick={() => toggle(f)} aria-label={f.shared_with_student ? "Esconder do aluno" : "Mostrar para o aluno"} title={f.shared_with_student ? "Esconder do aluno" : "Mostrar para o aluno"}>{f.shared_with_student ? <Eye size={18} /> : <EyeOff size={18} />}</button>}
          {trainer && <button type="button" className="pp-icon-btn danger" onClick={() => remove(f)} aria-label={`Apagar ${f.name}`}><Trash2 size={18} /></button>}
        </span>
      </li>)}</ul>}
  </section>;
}
