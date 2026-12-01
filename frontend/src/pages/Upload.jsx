import React, { useState, useRef } from 'react';
import { useNavigate } from 'react-router-dom';
import api, { getErrorMessage } from '../api';
import { UploadCloud, Check, X, Edit2, Loader2, PenTool, Sparkles, FileUp } from 'lucide-react';

const DOC_TYPES = ["Driving License", "Passport", "Insurance", "Certificate", "Contract"];

export default function Upload() {
  const [activeTab, setActiveTab] = useState('ai');
  const [file, setFile] = useState(null);
  const [extracting, setExtracting] = useState(false);
  const [extractedData, setExtractedData] = useState(null);
  const [error, setError] = useState('');

  const [editMode, setEditMode] = useState(false);
  const [formType, setFormType] = useState('');
  const [customType, setCustomType] = useState('');
  const [formDate, setFormDate] = useState('');

  const [saving, setSaving] = useState(false);
  const extractBtnRef = useRef(null);
  const navigate = useNavigate();

  const handleFileChange = (e) => {
    if (extracting) return;
    if (e.target.files && e.target.files[0]) {
      setFile(e.target.files[0]);
      setError('');
      setExtractedData(null);
      setTimeout(() => {
        extractBtnRef.current?.scrollIntoView({ behavior: 'smooth', block: 'center' });
      }, 100);
    }
  };

  const handleExtract = async () => {
    if (!file) return;
    setExtracting(true);
    setError('');

    const formData = new FormData();
    formData.append('file', file);

    try {
      const res = await api.post('/extract', formData, {
        headers: { 'Content-Type': 'multipart/form-data' }
      });
      setExtractedData(res.data);
      setFormType(res.data.document_type || 'Unknown');
      setFormDate(res.data.expiry_date || '');
    } catch (err) {
      setError(getErrorMessage(err, 'Extraction failed. Please try again or check the file format.'));
    } finally {
      setExtracting(false);
    }
  };

  const handleConfirm = async () => {
    const finalType = formType === 'Other' ? customType : formType;
    if (!finalType || finalType === 'Unknown') {
      setError('Please specify a valid document name.');
      return;
    }
    if (!formDate) {
      setError('Please specify an expiry date.');
      return;
    }

    setSaving(true);
    setError('');

    try {
      await api.post('/documents', {
        document_type: finalType,
        expiry_date: formDate
      });
      navigate('/dashboard');
    } catch (err) {
      setError(getErrorMessage(err, 'Failed to save document. Please try again.'));
      setSaving(false);
    }
  };

  const inputClass = "w-full px-4 py-3 bg-bone dark:bg-zinc-800 border border-ink/10 dark:border-zinc-700 focus:border-ink dark:focus:border-zinc-400 focus:bg-paper dark:focus:bg-zinc-900 rounded-lg outline-none transition-colors text-ink dark:text-zinc-100 placeholder-smoke/60 dark:placeholder-zinc-600";
  const inputFocusedClass = "w-full px-4 py-3 bg-bone dark:bg-zinc-800 border border-ink dark:border-zinc-400 rounded-lg outline-none text-ink dark:text-zinc-100";

  return (
    <div>
      {/* Header on Paper */}
      <section className="bg-paper dark:bg-zinc-950 py-12 sm:py-16 px-6 sm:px-12 transition-colors duration-300">
        <div className="max-w-3xl mx-auto text-center">
          <p className="lab-label text-[11px] text-smoke dark:text-zinc-500 mb-4">
            Document Ingestion · ExpiryTrack
          </p>
          <h1 className="text-4xl sm:text-[48px] font-medium tracking-tightest text-ink dark:text-zinc-100 leading-[1.11] mb-4">
            Add a <span className="text-gradient-iris">document.</span>
          </h1>
          <p className="text-smoke dark:text-zinc-400 text-base sm:text-lg max-w-xl mx-auto font-normal">
            Extract expiry dates automatically from a PDF or image, or enter details manually.
          </p>
        </div>
      </section>

      {/* Form Area on Warm Bone */}
      <section className="bg-bone dark:bg-zinc-900/40 min-h-[60vh] py-12 px-6 sm:px-12 transition-colors duration-300">
        <div className="max-w-3xl mx-auto">
          {error && (
            <div className="mb-8 p-4 bg-blush dark:bg-red-950/60 border border-ink/5 dark:border-red-800 text-ink dark:text-red-300 rounded-xl text-sm font-normal flex items-center gap-3">
              <span className="w-2.5 h-2.5 rounded-full bg-rose-600 flex-shrink-0"></span>
              {error}
            </div>
          )}

          {/* Tabs */}
          {!extractedData && (
            <div className="flex flex-wrap justify-center gap-3 mb-8">
              <button
                onClick={() => { if (!extracting) { setActiveTab('ai'); setError(''); } }}
                disabled={extracting}
                className={`flex items-center gap-2 px-6 py-2.5 rounded-full lab-label text-xs transition-colors disabled:opacity-50 disabled:cursor-not-allowed ${activeTab === 'ai' ? 'bg-ink dark:bg-zinc-100 text-paper dark:text-ink' : 'bg-paper dark:bg-zinc-900 text-smoke dark:text-zinc-400 border border-ink/10 dark:border-zinc-700 hover:text-ink dark:hover:text-zinc-200'}`}
              >
                <FileUp className="w-3.5 h-3.5" /> Document Upload
              </button>
              <button
                onClick={() => { if (!extracting) { setActiveTab('manual'); setError(''); } }}
                disabled={extracting}
                className={`flex items-center gap-2 px-6 py-2.5 rounded-full lab-label text-xs transition-colors disabled:opacity-50 disabled:cursor-not-allowed ${activeTab === 'manual' ? 'bg-ink dark:bg-zinc-100 text-paper dark:text-ink' : 'bg-paper dark:bg-zinc-900 text-smoke dark:text-zinc-400 border border-ink/10 dark:border-zinc-700 hover:text-ink dark:hover:text-zinc-200'}`}
              >
                <PenTool className="w-3.5 h-3.5" /> Manual Entry
              </button>
            </div>
          )}

          {/* AI Upload Section */}
          {!extractedData && activeTab === 'ai' && (
            <div className="bg-paper dark:bg-zinc-900 p-8 sm:p-10 rounded-3xl border border-ink/5 dark:border-zinc-800 transition-colors duration-300">
              <div className={`border border-dashed border-ink/20 dark:border-zinc-700 bg-bone dark:bg-zinc-800/60 rounded-2xl p-10 sm:p-12 text-center transition-colors group ${extracting ? 'opacity-60 pointer-events-none' : 'hover:border-ink/50 dark:hover:border-zinc-500'}`}>
                <UploadCloud className="w-10 h-10 text-ink dark:text-zinc-300 mx-auto mb-5 group-hover:-translate-y-0.5 transition-transform" />
                <h3 className="text-2xl font-medium tracking-tightest text-ink dark:text-zinc-100 mb-2">Select a document</h3>
                <p className="text-smoke dark:text-zinc-400 text-sm mb-7">PDF, JPG, or PNG up to 10MB.</p>

                <input
                  type="file"
                  id="file-upload"
                  className="hidden"
                  accept=".pdf,image/jpeg,image/png,image/jpg"
                  disabled={extracting}
                  onChange={handleFileChange}
                />
                <label
                  htmlFor="file-upload"
                  className={`bg-paper dark:bg-zinc-900 border border-ink/15 dark:border-zinc-700 text-ink dark:text-zinc-200 px-6 py-2.5 rounded-full text-sm font-medium transition-colors inline-block ${extracting ? 'opacity-50 cursor-not-allowed' : 'cursor-pointer hover:border-ink/40 dark:hover:border-zinc-500'}`}
                >
                  {extracting ? 'Processing File...' : 'Browse Files'}
                </label>

                {file && (
                  <div className="mt-6">
                    <span className="inline-block px-4 py-1.5 bg-mint dark:bg-zinc-900 border border-ink/5 dark:border-zinc-700 rounded-full lab-label text-[11px] text-ink dark:text-zinc-300">
                      {file.name}
                    </span>
                  </div>
                )}
              </div>

              <button
                ref={extractBtnRef}
                onClick={handleExtract}
                disabled={!file || extracting}
                className="w-full mt-6 bg-ink dark:bg-zinc-100 text-paper dark:text-ink font-medium py-3.5 px-6 rounded-full hover:opacity-90 transition-opacity disabled:opacity-50 flex items-center justify-center gap-2 text-sm tracking-tightest"
              >
                {extracting ? <><Loader2 className="w-4 h-4 animate-spin" /> Processing...</> : <><Sparkles className="w-4 h-4" /> Extract Details</>}
              </button>
            </div>
          )}

          {/* Manual Entry Section */}
          {!extractedData && activeTab === 'manual' && (
            <div className="bg-paper dark:bg-zinc-900 p-8 sm:p-10 rounded-3xl border border-ink/5 dark:border-zinc-800 transition-colors duration-300">
              <div className="space-y-6">
                <div>
                  <label className="block lab-label text-[11px] text-smoke dark:text-zinc-400 mb-2">Document Name / Type</label>
                  <input
                    type="text"
                    placeholder="Type document name (e.g. Training & Safety Certificate)"
                    value={formType}
                    onChange={(e) => setFormType(e.target.value)}
                    className={inputClass}
                  />
                  <div className="flex flex-wrap gap-2 mt-3">
                    {DOC_TYPES.map((t) => (
                      <button
                        key={t}
                        type="button"
                        onClick={() => setFormType(t)}
                        className={`px-3.5 py-1.5 rounded-full lab-label text-[11px] transition-colors ${formType === t ? 'bg-ink dark:bg-zinc-100 text-paper dark:text-ink' : 'bg-bone dark:bg-zinc-800 text-smoke dark:text-zinc-400 border border-ink/10 dark:border-zinc-700 hover:text-ink dark:hover:text-zinc-200'}`}
                      >
                        {t}
                      </button>
                    ))}
                  </div>
                </div>

                <div>
                  <label className="block lab-label text-[11px] text-smoke dark:text-zinc-400 mb-2">Expiry Date</label>
                  <input
                    type="date"
                    value={formDate}
                    onChange={(e) => setFormDate(e.target.value)}
                    className={inputClass}
                  />
                </div>
              </div>

              <button
                onClick={handleConfirm}
                disabled={saving}
                className="w-full mt-8 bg-ink dark:bg-zinc-100 text-paper dark:text-ink font-medium py-3.5 px-6 rounded-full hover:opacity-90 transition-opacity disabled:opacity-50 flex items-center justify-center gap-2 text-sm tracking-tightest"
              >
                {saving ? <Loader2 className="w-4 h-4 animate-spin" /> : <Check className="w-4 h-4" />}
                {saving ? 'Saving...' : 'Track Document'}
              </button>
            </div>
          )}

          {/* Verification / Edit Mode (After AI Extract) */}
          {extractedData && (
            <div className="bg-paper dark:bg-zinc-900 p-8 sm:p-10 rounded-3xl border border-ink/5 dark:border-zinc-800 transition-colors duration-300">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between mb-8 pb-6 border-b border-ink/5 dark:border-zinc-800 gap-4">
                <div>
                  <p className="lab-label text-[10px] text-smoke dark:text-zinc-500 mb-1">Extraction Complete</p>
                  <h2 className="text-2xl sm:text-[30px] font-medium tracking-tightest text-ink dark:text-zinc-100">Verification</h2>
                  <p className="text-smoke dark:text-zinc-400 text-sm mt-1">Review the extracted details before saving.</p>
                </div>
                <button
                  onClick={() => setEditMode(!editMode)}
                  className="text-ink dark:text-zinc-200 flex items-center justify-center gap-2 text-sm font-medium border border-ink/15 dark:border-zinc-700 hover:border-ink/40 dark:hover:border-zinc-500 bg-paper dark:bg-zinc-900 px-5 py-2 rounded-full transition-colors"
                >
                  <Edit2 className="w-3.5 h-3.5" /> {editMode ? 'Lock Fields' : 'Edit Fields'}
                </button>
              </div>

              <div className="space-y-6">
                <div>
                  <label className="block lab-label text-[11px] text-smoke dark:text-zinc-400 mb-2">Document Name / Type</label>
                  {editMode ? (
                    <>
                      <input
                        type="text"
                        placeholder="Type document name"
                        value={formType}
                        onChange={(e) => setFormType(e.target.value)}
                        className={inputFocusedClass}
                      />
                      <div className="flex flex-wrap gap-2 mt-3">
                        {DOC_TYPES.map((t) => (
                          <button
                            key={t}
                            type="button"
                            onClick={() => setFormType(t)}
                            className={`px-3.5 py-1.5 rounded-full lab-label text-[11px] transition-colors ${formType === t ? 'bg-ink dark:bg-zinc-100 text-paper dark:text-ink' : 'bg-bone dark:bg-zinc-800 text-smoke dark:text-zinc-400 border border-ink/10 dark:border-zinc-700 hover:text-ink dark:hover:text-zinc-200'}`}
                          >
                            {t}
                          </button>
                        ))}
                      </div>
                    </>
                  ) : (
                    <div className="px-4 py-3.5 bg-bone dark:bg-zinc-800 rounded-lg font-medium text-base text-ink dark:text-zinc-100 flex items-center gap-4">
                      {formType === 'Other' ? customType : formType}
                      {formType === 'Unknown' && (
                        <span className="text-rose-700 dark:text-red-300 lab-label text-[10px] bg-blush dark:bg-red-950 px-2.5 py-1 rounded-full">
                          Needs Edit
                        </span>
                      )}
                    </div>
                  )}
                </div>

                <div>
                  <label className="block lab-label text-[11px] text-smoke dark:text-zinc-400 mb-2">Expiry Date</label>
                  {editMode ? (
                    <input
                      type="date"
                      value={formDate}
                      onChange={(e) => setFormDate(e.target.value)}
                      className={inputFocusedClass}
                    />
                  ) : (
                    <div className="px-4 py-3.5 bg-bone dark:bg-zinc-800 rounded-lg font-medium text-base text-ink dark:text-zinc-100 flex items-center gap-4">
                      {formDate || (
                        <span className="text-rose-700 dark:text-red-300 lab-label text-[10px] bg-blush dark:bg-red-950 px-2.5 py-1 rounded-full">
                          Missing Date
                        </span>
                      )}
                    </div>
                  )}
                </div>
              </div>

              <div className="mt-10 flex flex-col sm:flex-row gap-3">
                <button
                  onClick={() => { setExtractedData(null); setFile(null); }}
                  className="flex-1 px-6 py-3.5 border border-ink/15 dark:border-zinc-700 text-smoke dark:text-zinc-400 hover:text-ink dark:hover:text-zinc-200 font-medium rounded-full hover:border-ink/40 dark:hover:border-zinc-500 transition-colors flex items-center justify-center gap-2 text-sm"
                >
                  <X className="w-4 h-4" /> Cancel
                </button>
                <button
                  onClick={handleConfirm}
                  disabled={saving}
                  className="flex-[2] bg-ink dark:bg-zinc-100 text-paper dark:text-ink px-6 py-3.5 rounded-full font-medium hover:opacity-90 transition-opacity flex items-center justify-center gap-2 disabled:opacity-50 text-sm tracking-tightest"
                >
                  {saving ? <Loader2 className="w-4 h-4 animate-spin" /> : <Check className="w-4 h-4" />}
                  {saving ? 'Saving...' : 'Confirm & Track'}
                </button>
              </div>
            </div>
          )}
        </div>
      </section>
    </div>
  );
}
