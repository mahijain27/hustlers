import React, { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { api } from '../../services/api.js';
import { shortId, formatDate } from '../../utils/rx.js';
import { useAuth } from '../../context/AuthContext.jsx';
import { reportPath } from '../../utils/roleRoutes.js';
import { ROUTES } from '../../constants/routes.js';
import Button from '../../components/ui/Button.jsx';
import Card from '../../components/ui/Card.jsx';
import ProcessingStep from '../../components/ui/ProcessingStep.jsx';
import Icon from '../../components/ui/Icon.jsx';
import { PrescriptionAnimation } from '../../components/rx/PrescriptionAnimation.jsx';

const STAGES = [
  { key: 'upload', label: 'Upload', icon: 'upload', at: 0 },
  { key: 'ocr', label: 'OCR text', icon: 'font_download', at: 2 },
  { key: 'ner', label: 'Medicines', icon: 'pill', at: 6 },
  { key: 'ix', label: 'Interactions', icon: 'hub', at: 10 },
  { key: 'report', label: 'Report', icon: 'description', at: 14 },
];

/** Shrink big phone photos before upload (Vercel accepts max ~4.5 MB per request). */
async function compressImage(file, maxSide = 1800, quality = 0.85) {
  if (!file.type.startsWith('image/')) return file;
  const bitmap = await createImageBitmap(file).catch(() => null);
  if (!bitmap) return file;
  const scale = Math.min(1, maxSide / Math.max(bitmap.width, bitmap.height));
  if (scale === 1 && file.size < 1.4 * 1024 * 1024) return file;
  const canvas = document.createElement('canvas');
  canvas.width = Math.round(bitmap.width * scale);
  canvas.height = Math.round(bitmap.height * scale);
  canvas.getContext('2d').drawImage(bitmap, 0, 0, canvas.width, canvas.height);
  const blob = await new Promise((res) => canvas.toBlob(res, 'image/jpeg', quality));
  return blob ? new File([blob], file.name.replace(/\.\w+$/, '') + '.jpg', { type: 'image/jpeg' }) : file;
}

function PharmacistScanPrescriptionPage() {
  const [scanState, setScanState] = useState('idle'); // idle, selected, analyzing
  const [selectedFile, setSelectedFile] = useState(null);
  const [previewUrl, setPreviewUrl] = useState(null);
  const { user } = useAuth();
  const isPatient = user?.role === 'patient';
  const [patientName, setPatientName] = useState(isPatient ? [user?.firstName, user?.lastName].filter(Boolean).join(' ') : '');
  const [patientEmail, setPatientEmail] = useState('');
  const [uploadError, setUploadError] = useState(null);
  const [elapsed, setElapsed] = useState(0);
  const [history, setHistory] = useState([]);
  const [engine, setEngine] = useState(null);

  const navigate = useNavigate();

  useEffect(() => {
    api.listPrescriptions(5).then((r) => setHistory(r.items || [])).catch(() => {});
    // Wake the free AI server while the user picks a photo
    api.getEngineStatus().then(setEngine).catch(() => setEngine({ online: false }));
  }, []);

  useEffect(() => {
    if (scanState !== 'analyzing') return undefined;
    setElapsed(0);
    const t = setInterval(() => setElapsed((e) => e + 1), 1000);
    return () => clearInterval(t);
  }, [scanState]);

  const handleSelectFile = (e) => {
    if (e.target.files && e.target.files[0]) {
      const file = e.target.files[0];
      setSelectedFile(file);
      setPreviewUrl(URL.createObjectURL(file));
      setScanState('selected');
      setUploadError(null);
    }
  };

  const triggerFileInput = () => {
    document.getElementById('file-upload').click();
  };

  const handleAnalyze = async () => {
    if (!selectedFile || !patientName.trim()) return;

    setScanState('analyzing');
    setUploadError(null);

    try {
      const small = await compressImage(selectedFile);
      const formData = new FormData();
      formData.append('image', small);
      formData.append('patientName', patientName.trim());
      if (patientEmail.trim()) formData.append('patientEmail', patientEmail.trim());

      const res = await api.uploadPrescription(formData);
      if (res.status === 'analyzed') {
        window.dispatchEvent(new Event('rxguard:data-changed'));
        navigate(reportPath(user?.role, res.prescriptionId));
        return;
      }
      throw new Error(res.errorMessage || 'Analysis failed. Please try again.');
    } catch (err) {
      setUploadError(err.message || 'Failed to analyse prescription');
      setScanState('selected');
      api.getEngineStatus().then(setEngine).catch(() => {});
    }
  };

  const handleReset = () => {
    setScanState('idle');
    setSelectedFile(null);
    if (previewUrl) URL.revokeObjectURL(previewUrl);
    setPreviewUrl(null);
    setUploadError(null);
    if (!isPatient) {
      setPatientName('');
      setPatientEmail('');
    }
  };

  const stageIdx = STAGES.reduce((acc, st, i) => (elapsed >= st.at ? i : acc), 0);
  const progress = Math.min(95, Math.round(8 + elapsed * 6));
  const pollingError = null;
  const status = STAGES[stageIdx].label;

  return (
    <section className="space-y-6">
      <header className="space-y-1">
        <h1 className="font-serif text-[2.6rem] leading-none text-foreground">{isPatient ? 'Check a prescription' : 'Scan prescription'}</h1>
        <p className="text-sm text-muted">
          {isPatient
            ? 'Upload a photo of your prescription. RxGuard lists the medicines and warns you about risky combinations.'
            : 'Upload a prescription photo for an AI‑assisted safety check. Works best on printed or clearly written prescriptions.'}
        </p>
      </header>

      <div className="space-y-8">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8">
          <div className="lg:col-span-8 space-y-6">

            {engine && !engine.online && (
              <div className="bg-peach text-foreground p-4 rounded-2xl text-sm font-medium flex items-start gap-2">
                <Icon name="info" size={16} className="mt-0.5 shrink-0 text-danger" />
                The free AI server is asleep and is waking up now. Your first scan may take up to a minute.
              </div>
            )}

            {/* Error alerts */}
            {(uploadError || pollingError) && (
              <div className="bg-danger/10 text-danger p-4 rounded-xl border border-danger/20 font-bold mb-4">
                <Icon name="error" className="inline mr-2" /> {uploadError || pollingError}
              </div>
            )}

            <input
              type="file"
              id="file-upload"
              className="hidden"
              accept="image/png, image/jpeg, image/jpg"
              onChange={handleSelectFile}
            />

            {scanState === 'idle' && (
              <div className="relative overflow-hidden bg-surface rounded-[32px] border-2 border-dashed border-border p-10 flex flex-col items-center justify-center text-center transition-all hover:border-primary/60 hover:bg-mint/30 cursor-pointer" onClick={triggerFileInput}>
                <div className="relative mb-8 w-60 rx-float" style={{ '--r': '-2deg' }}>
                  <div className="absolute inset-0 translate-x-3 translate-y-3 rounded-[28px] bg-lilac" />
                  <PrescriptionAnimation className="relative !shadow-lift" doctor="Your upload" />
                </div>
                <div className="max-w-sm">
                  <h3 className="font-serif text-3xl mb-2 text-foreground">
                    Drop your prescription here
                  </h3>
                  <p className="text-sm text-muted mb-8 leading-relaxed">
                    JPG or PNG photo. Printed and neatly written prescriptions read best.
                  </p>
                </div>
                <div className="flex flex-wrap justify-center gap-4">
                  <Button variant="primary" icon="add_photo_alternate" onClick={(e) => { e.stopPropagation(); triggerFileInput(); }}>
                    Select file
                  </Button>
                </div>
              </div>
            )}

            {scanState !== 'idle' && selectedFile && (
              <Card className="shadow-sm">
                <div className="flex items-center justify-between mb-4 px-2">
                  <div className="flex items-center gap-3">
                    <Icon name="task_alt" size={20} className="text-primary" />
                    <span className="font-bold text-sm text-foreground">
                      {selectedFile.name}
                    </span>
                    <span className="text-[10px] text-muted uppercase font-bold tracking-widest bg-surface-muted px-2 py-1 rounded-md">
                      Selected
                    </span>
                  </div>
                  {scanState !== 'analyzing' && (
                    <button
                      type="button"
                      onClick={handleReset}
                      className="text-muted hover:text-danger transition-colors p-2"
                      aria-label="Remove file"
                    >
                      <Icon name="delete" size={20} />
                    </button>
                  )}
                </div>

                {/* Dynamically entered patient name as required by API, showing simple input */}
                {scanState === 'selected' && !isPatient && (
                  <div className="mb-4 grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <div>
                      <label htmlFor="patientName" className="block text-foreground text-sm font-bold mb-2">Patient name (required)</label>
                      <input
                        id="patientName"
                        type="text"
                        value={patientName}
                        placeholder="e.g. Ramesh Kumar"
                        onChange={(e) => setPatientName(e.target.value)}
                        className="w-full px-4 py-3 rounded-2xl border border-border bg-surface text-foreground focus:outline-none focus:ring-4 focus:ring-primary/15"
                      />
                    </div>
                    <div>
                      <label htmlFor="patientEmail" className="block text-foreground text-sm font-bold mb-2">Patient email (optional)</label>
                      <input
                        id="patientEmail"
                        type="email"
                        value={patientEmail}
                        placeholder="Shows it in the patient's RxGuard app"
                        onChange={(e) => setPatientEmail(e.target.value)}
                        className="w-full px-4 py-3 rounded-2xl border border-border bg-surface text-foreground focus:outline-none focus:ring-4 focus:ring-primary/15"
                      />
                    </div>
                  </div>
                )}

                <div className="relative rounded-lg overflow-hidden h-64 bg-surface-muted border border-border">
                  <div className="absolute inset-0 flex items-center justify-center">
                    {previewUrl ? (
                      <img src={previewUrl} alt="Prescription preview" className="w-full h-full object-contain bg-background-dark/30" />
                    ) : (
                      <div className="w-full h-full bg-surface-muted flex flex-col justify-center items-center text-muted">
                        <Icon name="image" size={48} className="opacity-20" />
                        <span className="font-semibold opacity-50 mt-2">No preview available</span>
                      </div>
                    )}
                  </div>
                  <div className="absolute bottom-4 left-4 right-4 bg-surface/90 backdrop-blur px-4 py-2 rounded-lg flex justify-between items-center shadow-sm">
                    <span className="text-xs font-semibold text-muted">
                      Type: {selectedFile.type}
                    </span>
                    <span className="text-xs font-semibold text-muted">Size: {(selectedFile.size / 1024 / 1024).toFixed(2)} MB</span>
                  </div>
                </div>
              </Card>
            )}

            {(scanState === 'selected' || scanState === 'analyzing') && (
              <div className="flex flex-col sm:flex-row gap-4 mt-6">
                <Button
                  variant="primary"
                  className="flex-1 py-4 text-base"
                  icon="analytics"
                  onClick={handleAnalyze}
                  disabled={scanState === 'analyzing' || !patientName.trim()}
                >
                  {scanState === 'analyzing' ? 'Uploading & Analyzing...' : 'Analyze prescription'}
                </Button>
              </div>
            )}

          </div>

          <div className="lg:col-span-4 space-y-6">
            <Card className="bg-primary/5 border-primary/20">
              <h3 className="font-bold text-lg mb-4 flex items-center gap-2 text-foreground tracking-tight">
                <Icon name="info" size={20} className="text-primary" />
                Scanning tips
              </h3>
              <ul className="space-y-4 text-sm text-foreground">
                <li className="flex gap-3">
                  <Icon name="light_mode" size={20} className="text-primary shrink-0" />
                  <p className="leading-snug font-medium">
                    Ensure good lighting and avoid reflections on glossy paper.
                  </p>
                </li>
                <li className="flex gap-3">
                  <Icon name="center_focus_strong" size={20} className="text-primary shrink-0" />
                  <p className="leading-snug font-medium">
                    Hold the camera steady and keep the entire page within the frame.
                  </p>
                </li>
                <li className="flex gap-3">
                  <Icon name="info" size={20} className="text-warning shrink-0" />
                  <p className="leading-snug font-medium">
                    Printed prescriptions read best. Handwriting is read line by line with a handwriting model, but very rough writing can still be missed. Check the list on the report and use “Edit medicines” to correct it.
                  </p>
                </li>
              </ul>
            </Card>

            <Card noPadding>
              <div className="px-6 py-4 border-b border-border flex justify-between items-center bg-surface-muted/50">
                <h3 className="font-bold text-foreground tracking-tight">Recent history</h3>
              </div>
              <div className="divide-y divide-border">
                {history.length === 0 && (
                  <p className="p-4 text-sm text-muted">No scans yet.</p>
                )}
                {history.map((item) => {
                  const ok = item.status === 'analyzed';
                  const risky = ok && item.riskLevel !== 'low';
                  return (
                    <button
                      type="button"
                      key={item.id}
                      disabled={!ok}
                      onClick={() => navigate(reportPath(user?.role, item.id))}
                      className="w-full text-left p-4 hover:bg-surface-muted transition-colors flex items-center gap-4 disabled:opacity-60 disabled:cursor-default"
                    >
                      <div className={`size-10 rounded-lg flex items-center justify-center ${!ok ? 'bg-danger/10 text-danger' : risky ? 'bg-warning/10 text-warning' : 'bg-success/10 text-success'}`}>
                        <Icon name={!ok ? 'error' : risky ? 'warning' : 'check_circle'} size={20} />
                      </div>
                      <div className="flex-1 min-w-0">
                        <p className="text-sm font-bold truncate text-foreground">
                          {item.patientName} · {ok ? item.medicines?.join(', ') || 'No medicines found' : 'Failed'}
                        </p>
                        <p className="text-xs text-muted font-medium mt-0.5">
                          {shortId(item.id)} • {formatDate(item.createdAt)}
                        </p>
                      </div>
                    </button>
                  );
                })}
              </div>
            </Card>
          </div>
        </div>

        {scanState === 'analyzing' && (
          <div className="mt-12 p-1 bg-gradient-to-r from-primary/30 via-accent-pink/30 to-primary/30 rounded-2xl shadow-xl relative overflow-hidden ">
            <div className="bg-surface dark:bg-background-dark rounded-[0.9rem] p-6 lg:p-8">
              <div className="flex flex-col lg:flex-row items-center gap-8">
                <div className="relative size-24 lg:size-32 shrink-0">
                  <svg className="w-full h-full -rotate-90">
                    <circle
                      className="text-border"
                      cx="50%"
                      cy="50%"
                      r="45%"
                      fill="transparent"
                      stroke="currentColor"
                      strokeWidth="8"
                    />
                    <circle
                      className="text-primary transition-all duration-300 ease-out"
                      cx="50%"
                      cy="50%"
                      r="45%"
                      fill="transparent"
                      stroke="currentColor"
                      strokeWidth="8"
                      strokeDasharray="283"
                      strokeDashoffset={283 - (283 * progress) / 100}
                    />
                  </svg>
                  <div className="absolute inset-0 flex flex-col items-center justify-center">
                    <span className="text-xl lg:text-2xl font-black text-primary">{progress}%</span>
                    <span className="text-[9px] lg:text-[10px] font-bold uppercase tracking-widest text-muted mt-1">
                      {status}
                    </span>
                  </div>
                </div>
                <div className="flex-1 w-full">
                  <p className="text-sm text-muted mb-3">
                    {elapsed < 20
                      ? 'Reading the prescription with Mahi\'s OCR + NER models…'
                      : 'Still working — the free AI server may be waking up (up to a minute).'}
                  </p>
                <div className="grid grid-cols-2 md:grid-cols-5 gap-4 w-full">
                  {STAGES.map((st, i) => (
                    <ProcessingStep key={st.key} icon={st.icon} label={st.label} completed={i < stageIdx} active={i === stageIdx} />
                  ))}
                </div>
                </div>
              </div>
            </div>
          </div>
        )}
      </div>
    </section>
  );
}

export default PharmacistScanPrescriptionPage;
