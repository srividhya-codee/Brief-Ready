import { useRef, useState } from 'react';
import {
  CheckCircle2,
  MapPin,
  Plus,
  Scale,
  Upload,
  XCircle,
} from 'lucide-react';
import { DESIGN_PRESETS, resolveDesignImage } from '../../config/designPresets';
import {
  createDesignBattle,
  createFeedbackPin,
  decideDesignBattle,
  updateFeedbackPinStatus,
} from '../../lib/briefService';
import { compressImageToDataUrl } from '../../lib/imageUtils';
import { formatTimestamp } from '../../lib/validation';
import type {
  DesignBattleDecision,
  DesignBattleDoc,
  FeedbackPinDoc,
  FeedbackPinStatus,
  ProjectDoc,
  UserProfile,
} from '../../types';

interface DesignBattlePanelProps {
  project: ProjectDoc;
  profile: UserProfile;
  battles: DesignBattleDoc[];
  feedbackPins: FeedbackPinDoc[];
  initialPinTarget?: { id: string; label: string; imageSource: string } | null;
  onClearInitialPinTarget?: () => void;
}

export function DesignBattlePanel({
  project,
  profile,
  battles,
  feedbackPins,
  initialPinTarget,
  onClearInitialPinTarget,
}: DesignBattlePanelProps) {
  const isClient = profile.role === 'client';
  const [showCreate, setShowCreate] = useState(false);
  const [title, setTitle] = useState('');
  const [prompt, setPrompt] = useState('');
  const [conceptATitle, setConceptATitle] = useState('Concept A');
  const [conceptADesc, setConceptADesc] = useState('');
  const [conceptAImage, setConceptAImage] = useState(DESIGN_PRESETS[0].id);
  const [conceptBTitle, setConceptBTitle] = useState('Concept B');
  const [conceptBDesc, setConceptBDesc] = useState('');
  const [conceptBImage, setConceptBImage] = useState(DESIGN_PRESETS[1].id);
  const [creating, setCreating] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const [feedbackDrafts, setFeedbackDrafts] = useState<Record<string, string>>({});
  const [decidingId, setDecidingId] = useState<string | null>(null);

  // Pin Your Feedback interactive state
  const [pinTarget, setPinTarget] = useState<{ id: string; label: string; imageSource: string }>(
    initialPinTarget || {
      id: DESIGN_PRESETS[0].id,
      label: DESIGN_PRESETS[0].label,
      imageSource: DESIGN_PRESETS[0].id,
    }
  );
  const [draftPinCoords, setDraftPinCoords] = useState<{ xPct: number; yPct: number } | null>(null);
  const [pinAreaLabel, setPinAreaLabel] = useState('');
  const [pinBody, setPinBody] = useState('');
  const [savingPin, setSavingPin] = useState(false);
  const [resolutionNotes, setResolutionNotes] = useState<Record<string, string>>({});

  const fileARef = useRef<HTMLInputElement | null>(null);
  const fileBRef = useRef<HTMLInputElement | null>(null);

  if (initialPinTarget && initialPinTarget.id !== pinTarget.id) {
    setPinTarget(initialPinTarget);
    onClearInitialPinTarget?.();
  }

  const handleUploadConcept = async (slot: 'a' | 'b', file: File | null) => {
    if (!file) return;
    setError(null);
    try {
      const dataUrl = await compressImageToDataUrl(file);
      if (slot === 'a') setConceptAImage(dataUrl);
      else setConceptBImage(dataUrl);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not process image.');
    }
  };

  const handleCreateBattle = async () => {
    if (!title.trim()) {
      setError('Please enter a comparison title.');
      return;
    }
    setCreating(true);
    setError(null);
    try {
      await createDesignBattle({
        projectId: project.id,
        title,
        prompt,
        conceptATitle,
        conceptADesc,
        conceptAImage,
        conceptBTitle,
        conceptBDesc,
        conceptBImage,
        actor: profile,
      });
      setTitle('');
      setPrompt('');
      setConceptADesc('');
      setConceptBDesc('');
      setShowCreate(false);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not create Design Battle.');
    } finally {
      setCreating(false);
    }
  };

  const handleDecide = async (
    battle: DesignBattleDoc,
    decision: Exclude<DesignBattleDecision, 'pending'>
  ) => {
    setDecidingId(battle.id);
    setError(null);
    try {
      await decideDesignBattle({
        projectId: project.id,
        battle,
        decision,
        feedback: feedbackDrafts[battle.id] ?? battle.feedback ?? '',
        actor: profile,
      });
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Only the project client can save a decision.');
    } finally {
      setDecidingId(null);
    }
  };

  const handleImageClick = (e: React.MouseEvent<HTMLDivElement>) => {
    const rect = e.currentTarget.getBoundingClientRect();
    const xPct = ((e.clientX - rect.left) / rect.width) * 100;
    const yPct = ((e.clientY - rect.top) / rect.height) * 100;
    setDraftPinCoords({ xPct, yPct });
  };

  const handleSavePin = async () => {
    if (!draftPinCoords || !pinBody.trim()) return;
    setSavingPin(true);
    setError(null);
    try {
      await createFeedbackPin({
        projectId: project.id,
        targetId: pinTarget.id,
        targetLabel: pinTarget.label,
        areaLabel: pinAreaLabel.trim() || 'Clicked area',
        xPct: draftPinCoords.xPct,
        yPct: draftPinCoords.yPct,
        body: pinBody.trim(),
        actor: profile,
      });
      setDraftPinCoords(null);
      setPinAreaLabel('');
      setPinBody('');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not add feedback pin.');
    } finally {
      setSavingPin(false);
    }
  };

  const handlePinStatus = async (pin: FeedbackPinDoc, status: FeedbackPinStatus) => {
    try {
      await updateFeedbackPinStatus({
        projectId: project.id,
        pin,
        status,
        resolutionNote: resolutionNotes[pin.id] ?? pin.resolutionNote ?? '',
        actor: profile,
      });
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not update pin status.');
    }
  };

  const targetPins = feedbackPins.filter((p) => p.targetId === pinTarget.id);

  return (
    <div className="space-y-6">
      {/* Design Battle Section */}
      <section className="card-saas border border-[#A7DCFF]/80 rounded-2xl p-5 sm:p-6 space-y-5">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div>
            <p className="text-[11px] font-semibold uppercase tracking-[0.12em] text-[#124F7A]">
              Stage 4 · Design Battle
            </p>
            <h2 className="font-display text-xl sm:text-2xl font-bold text-[#1D1B2A] mt-0.5">
              Compare Design A vs Design B
            </h2>
            <p className="text-xs sm:text-sm text-[#55526B] mt-1">
              Freelancers share two layout options; clients pick their favourite or explain what to change.
            </p>
          </div>
          {!isClient && (
            <button
              type="button"
              onClick={() => setShowCreate((v) => !v)}
              className="btn-gradient-sky inline-flex items-center gap-2 px-4 py-2.5 rounded-xl text-white text-xs font-semibold cursor-pointer shrink-0"
            >
              <Plus className="w-4 h-4" />
              New Design Battle
            </button>
          )}
        </div>

        {error && (
          <div className="text-xs text-rose-800 bg-rose-50 border border-rose-200 rounded-xl px-4 py-2.5">
            {error}
          </div>
        )}

        {showCreate && (
          <div className="rounded-2xl bg-[#D9F0FF]/35 border border-[#A7DCFF] p-5 space-y-4">
            <div className="grid sm:grid-cols-2 gap-3">
              <input
                type="text"
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                placeholder="Battle title (e.g., Homepage Hero Layout)"
                className="px-3.5 py-2.5 text-sm bg-white border border-slate-200 rounded-xl focus:outline-none focus:border-[#1468A3]"
              />
              <input
                type="text"
                value={prompt}
                onChange={(e) => setPrompt(e.target.value)}
                placeholder="Question for client (e.g., Which feels friendlier?)"
                className="px-3.5 py-2.5 text-sm bg-white border border-slate-200 rounded-xl focus:outline-none focus:border-[#1468A3]"
              />
            </div>

            <div className="grid sm:grid-cols-2 gap-4">
              {(['a', 'b'] as const).map((slot) => {
                const cTitle = slot === 'a' ? conceptATitle : conceptBTitle;
                const setCTitle = slot === 'a' ? setConceptATitle : setConceptBTitle;
                const cDesc = slot === 'a' ? conceptADesc : conceptBDesc;
                const setCDesc = slot === 'a' ? setConceptADesc : setConceptBDesc;
                const cImg = slot === 'a' ? conceptAImage : conceptBImage;
                const setCImg = slot === 'a' ? setConceptAImage : setConceptBImage;
                const fRef = slot === 'a' ? fileARef : fileBRef;
                return (
                  <div key={slot} className="bg-white rounded-xl border border-slate-200 p-4 space-y-2.5">
                    <div className="text-xs font-bold uppercase tracking-wider text-[#124F7A]">
                      Design {slot.toUpperCase()}
                    </div>
                    <img
                      src={resolveDesignImage(cImg)}
                      alt={cTitle}
                      className="w-full aspect-[4/3] rounded-lg object-cover object-top bg-slate-100"
                    />
                    <div className="flex flex-wrap gap-1.5">
                      {DESIGN_PRESETS.slice(0, 4).map((p) => (
                        <button
                          key={p.id}
                          type="button"
                          onClick={() => setCImg(p.id)}
                          className="text-[10px] font-medium px-2 py-1 rounded-full bg-slate-100 hover:bg-[#D9F0FF] cursor-pointer"
                        >
                          {p.label}
                        </button>
                      ))}
                      <input
                        ref={fRef}
                        type="file"
                        accept="image/*"
                        className="hidden"
                        onChange={(e) => handleUploadConcept(slot, e.target.files?.[0] || null)}
                      />
                      <button
                        type="button"
                        onClick={() => fRef.current?.click()}
                        className="text-[10px] font-semibold px-2 py-1 rounded-full bg-[#E9DFFF] text-[#4B2E8A] inline-flex items-center gap-1 cursor-pointer"
                      >
                        <Upload className="w-3 h-3" /> Upload
                      </button>
                    </div>
                    <input
                      type="text"
                      value={cTitle}
                      onChange={(e) => setCTitle(e.target.value)}
                      placeholder="Concept title"
                      className="w-full px-3 py-2 text-xs bg-[#FFF9F2] border border-slate-200 rounded-lg"
                    />
                    <input
                      type="text"
                      value={cDesc}
                      onChange={(e) => setCDesc(e.target.value)}
                      placeholder="Short note explaining this option"
                      className="w-full px-3 py-2 text-xs bg-[#FFF9F2] border border-slate-200 rounded-lg"
                    />
                  </div>
                );
              })}
            </div>

            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setShowCreate(false)}
                className="px-4 py-2 rounded-xl text-xs font-medium text-[#55526B] hover:bg-white cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="button"
                disabled={creating}
                onClick={handleCreateBattle}
                className="btn-gradient-primary px-5 py-2 rounded-xl text-white text-xs font-semibold cursor-pointer disabled:opacity-50"
              >
                {creating ? 'Posting...' : 'Post comparison'}
              </button>
            </div>
          </div>
        )}

        {battles.length === 0 ? (
          <div className="rounded-xl border border-dashed border-slate-300 bg-[#FFF9F2] p-6 text-center text-sm text-[#55526B]">
            <Scale className="w-6 h-6 text-[#124F7A] mx-auto mb-2" />
            {isClient
              ? 'No design comparisons yet. Your freelancer can post Design A vs Design B here.'
              : 'Click "New Design Battle" to share two design options for client feedback.'}
          </div>
        ) : (
          <div className="space-y-5">
            {battles.map((battle) => {
              const feedbackVal = feedbackDrafts[battle.id] ?? battle.feedback ?? '';
              return (
                <div
                  key={battle.id}
                  className="rounded-2xl border border-slate-200 bg-white overflow-hidden"
                >
                  <div className="px-5 py-4 bg-[#D9F0FF]/40 border-b border-slate-100 flex flex-wrap items-center justify-between gap-2">
                    <div>
                      <h3 className="font-display font-bold text-lg text-[#1D1B2A]">
                        {battle.title}
                      </h3>
                      {battle.prompt && (
                        <p className="text-xs text-[#55526B] mt-0.5">{battle.prompt}</p>
                      )}
                    </div>
                    <span
                      className={`text-xs font-semibold px-3 py-1 rounded-full ${
                        battle.decision === 'a' || battle.decision === 'b'
                          ? 'bg-[#DDF4E7] text-[#165A38]'
                          : battle.decision === 'neither'
                            ? 'bg-[#FFE0D6] text-[#8F3520]'
                            : 'bg-white border border-slate-200 text-[#55526B]'
                      }`}
                    >
                      {battle.decision === 'a'
                        ? 'Winner: Design A'
                        : battle.decision === 'b'
                          ? 'Winner: Design B'
                          : battle.decision === 'neither'
                            ? 'Decision: Neither'
                            : 'Waiting for client choice'}
                    </span>
                  </div>

                  <div className="p-5 space-y-4">
                    <div className="grid sm:grid-cols-2 gap-4">
                      {(
                        [
                          {
                            slot: 'a' as const,
                            label: battle.conceptATitle,
                            desc: battle.conceptADesc,
                            img: battle.conceptAImage,
                          },
                          {
                            slot: 'b' as const,
                            label: battle.conceptBTitle,
                            desc: battle.conceptBDesc,
                            img: battle.conceptBImage,
                          },
                        ] as const
                      ).map((c) => {
                        const isWinner = battle.decision === c.slot;
                        return (
                          <div
                            key={c.slot}
                            className={`rounded-xl border-2 overflow-hidden flex flex-col ${
                              isWinner
                                ? 'border-[#16794B] bg-[#DDF4E7]/25'
                                : 'border-slate-200 bg-white'
                            }`}
                          >
                            <img
                              src={resolveDesignImage(c.img)}
                              alt={c.label}
                              className="w-full aspect-[4/3] object-cover object-top bg-slate-100"
                            />
                            <div className="p-3.5 space-y-2 flex-1 flex flex-col">
                              <div className="flex items-center justify-between gap-2">
                                <span className="font-display font-bold text-sm text-[#1D1B2A]">
                                  Design {c.slot.toUpperCase()}: {c.label}
                                </span>
                                {isWinner && (
                                  <CheckCircle2 className="w-4 h-4 text-[#16794B] shrink-0" />
                                )}
                              </div>
                              {c.desc && <p className="text-xs text-[#55526B]">{c.desc}</p>}
                              <button
                                type="button"
                                onClick={() =>
                                  setPinTarget({
                                    id: `${battle.id}_${c.slot}`,
                                    label: `${battle.title} · Design ${c.slot.toUpperCase()}`,
                                    imageSource: c.img,
                                  })
                                }
                                className="mt-auto self-start text-[11px] font-semibold text-[#124F7A] hover:underline cursor-pointer"
                              >
                                Pin feedback on this option &darr;
                              </button>
                            </div>
                          </div>
                        );
                      })}
                    </div>

                    {isClient ? (
                      <div className="space-y-3 pt-3 border-t border-slate-100">
                        <input
                          type="text"
                          value={feedbackVal}
                          onChange={(e) =>
                            setFeedbackDrafts((prev) => ({ ...prev, [battle.id]: e.target.value }))
                          }
                          placeholder="Explain what you like or what you want changed..."
                          className="w-full px-3.5 py-2.5 text-sm bg-[#FFF9F2] border border-slate-200 rounded-xl focus:outline-none focus:border-[#5B3DF5]"
                        />
                        <div className="flex flex-wrap gap-2.5">
                          <button
                            type="button"
                            disabled={decidingId === battle.id}
                            onClick={() => handleDecide(battle, 'a')}
                            className="btn-gradient-mint px-4 py-2 rounded-xl text-white text-xs font-semibold cursor-pointer"
                          >
                            Choose Design A
                          </button>
                          <button
                            type="button"
                            disabled={decidingId === battle.id}
                            onClick={() => handleDecide(battle, 'b')}
                            className="btn-gradient-sky px-4 py-2 rounded-xl text-white text-xs font-semibold cursor-pointer"
                          >
                            Choose Design B
                          </button>
                          <button
                            type="button"
                            disabled={decidingId === battle.id}
                            onClick={() => handleDecide(battle, 'neither')}
                            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-[#FFE0D6] text-[#8F3520] text-xs font-semibold hover:bg-[#FBD1C3] cursor-pointer"
                          >
                            <XCircle className="w-3.5 h-3.5" />
                            Neither — request changes
                          </button>
                        </div>
                      </div>
                    ) : (
                      battle.feedback && (
                        <div className="rounded-xl bg-[#FFF9F2] border border-slate-200 px-4 py-3 text-xs text-[#1D1B2A]">
                          <span className="font-semibold">Client feedback:</span> {battle.feedback}
                          {battle.decidedByName && (
                            <span className="text-[#55526B] ml-2">
                              — {battle.decidedByName} ({formatTimestamp(battle.decidedAt)})
                            </span>
                          )}
                        </div>
                      )
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </section>

      {/* Pin Your Feedback Interactive Preview */}
      <section className="card-saas border border-[#F7B9A6]/70 rounded-2xl p-5 sm:p-6 space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
          <div className="flex items-center gap-2.5">
            <div className="w-9 h-9 rounded-xl bg-[#FFE0D6] text-[#8F3520] flex items-center justify-center">
              <MapPin className="w-4 h-4" />
            </div>
            <div>
              <h3 className="font-display text-lg font-bold text-[#1D1B2A]">Pin your feedback</h3>
              <p className="text-xs text-[#55526B]">
                Click anywhere on the preview below to drop a comment pin (e.g., button colour, image, or layout).
              </p>
            </div>
          </div>

          <select
            value={pinTarget.id}
            onChange={(e) => {
              const preset = DESIGN_PRESETS.find((p) => p.id === e.target.value);
              if (preset) {
                setPinTarget({ id: preset.id, label: preset.label, imageSource: preset.id });
                setDraftPinCoords(null);
              }
            }}
            className="text-xs font-medium bg-white border border-slate-200 rounded-xl px-3 py-2 cursor-pointer"
          >
            {DESIGN_PRESETS.map((p) => (
              <option key={p.id} value={p.id}>
                Preview: {p.label}
              </option>
            ))}
          </select>
        </div>

        <div className="grid lg:grid-cols-12 gap-5 items-start">
          <div className="lg:col-span-7">
            <div
              onClick={handleImageClick}
              className="relative rounded-2xl overflow-hidden border border-slate-200 cursor-crosshair select-none bg-slate-100"
            >
              <img
                src={resolveDesignImage(pinTarget.imageSource)}
                alt={pinTarget.label}
                className="w-full h-auto block"
              />
              {targetPins.map((pin, idx) => (
                <div
                  key={pin.id}
                  style={{ left: `${pin.xPct}%`, top: `${pin.yPct}%` }}
                  className={`absolute -translate-x-1/2 -translate-y-1/2 w-7 h-7 rounded-full text-white text-xs font-bold flex items-center justify-center shadow-md border-2 border-white ${
                    pin.status === 'resolved'
                      ? 'bg-[#16794B]'
                      : pin.status === 'rejected'
                        ? 'bg-rose-600'
                        : 'bg-[#5B3DF5]'
                  }`}
                  title={`${pin.areaLabel}: ${pin.body}`}
                >
                  {idx + 1}
                </div>
              ))}
              {draftPinCoords && (
                <div
                  style={{ left: `${draftPinCoords.xPct}%`, top: `${draftPinCoords.yPct}%` }}
                  className="absolute -translate-x-1/2 -translate-y-1/2 w-7 h-7 rounded-full bg-orange-500 text-white text-xs font-bold flex items-center justify-center shadow-lg border-2 border-white animate-pulse"
                >
                  +
                </div>
              )}
            </div>

            {draftPinCoords && (
              <div className="mt-3 rounded-xl bg-[#FFE0D6]/40 border border-[#F7B9A6] p-4 space-y-2.5">
                <div className="text-xs font-bold text-[#8F3520]">New pin comment</div>
                <div className="grid sm:grid-cols-2 gap-2.5">
                  <input
                    type="text"
                    value={pinAreaLabel}
                    onChange={(e) => setPinAreaLabel(e.target.value)}
                    placeholder="Area (e.g., Hero button, Main photo)"
                    className="px-3 py-2 text-xs bg-white border border-slate-200 rounded-lg"
                  />
                  <input
                    type="text"
                    value={pinBody}
                    onChange={(e) => setPinBody(e.target.value)}
                    placeholder="What should change here?"
                    className="px-3 py-2 text-xs bg-white border border-slate-200 rounded-lg"
                  />
                </div>
                <div className="flex justify-end gap-2">
                  <button
                    type="button"
                    onClick={() => setDraftPinCoords(null)}
                    className="px-3 py-1.5 text-xs text-[#55526B] hover:bg-white rounded-lg cursor-pointer"
                  >
                    Cancel
                  </button>
                  <button
                    type="button"
                    disabled={savingPin || !pinBody.trim()}
                    onClick={handleSavePin}
                    className="btn-gradient-primary px-4 py-1.5 rounded-lg text-white text-xs font-semibold disabled:opacity-50 cursor-pointer"
                  >
                    {savingPin ? 'Saving...' : 'Drop pin'}
                  </button>
                </div>
              </div>
            )}
          </div>

          <div className="lg:col-span-5 space-y-3">
            <div className="text-xs font-semibold uppercase tracking-wider text-[#55526B]">
              Comments on {pinTarget.label} ({targetPins.length})
            </div>
            {targetPins.length === 0 ? (
              <p className="text-xs text-[#55526B] bg-[#FFF9F2] border border-slate-200/80 rounded-xl p-4">
                No pins yet on this preview. Click anywhere on the image to leave specific visual feedback.
              </p>
            ) : (
              <div className="space-y-2.5 max-h-96 overflow-y-auto pr-1">
                {targetPins.map((pin, idx) => (
                  <div
                    key={pin.id}
                    className="rounded-xl border border-slate-200 bg-white p-3.5 space-y-2 text-xs"
                  >
                    <div className="flex items-start justify-between gap-2">
                      <div className="flex items-center gap-2">
                        <span
                          className={`w-5 h-5 rounded-full text-white text-[10px] font-bold flex items-center justify-center shrink-0 ${
                            pin.status === 'resolved'
                              ? 'bg-[#16794B]'
                              : pin.status === 'rejected'
                                ? 'bg-rose-600'
                                : 'bg-[#5B3DF5]'
                          }`}
                        >
                          {idx + 1}
                        </span>
                        <span className="font-bold text-[#1D1B2A]">{pin.areaLabel}</span>
                      </div>
                      <span
                        className={`text-[10px] font-semibold uppercase px-2 py-0.5 rounded-full ${
                          pin.status === 'resolved'
                            ? 'bg-[#DDF4E7] text-[#165A38]'
                            : pin.status === 'rejected'
                              ? 'bg-rose-50 text-rose-700'
                              : 'bg-[#E9DFFF] text-[#4B2E8A]'
                        }`}
                      >
                        {pin.status}
                      </span>
                    </div>
                    <p className="text-[#1D1B2A] leading-relaxed">{pin.body}</p>
                    <div className="text-[11px] text-[#55526B]">
                      {pin.authorName} ({pin.authorRole}) &middot; {formatTimestamp(pin.createdAt)}
                    </div>

                    <div className="pt-2 border-t border-slate-100 flex flex-wrap items-center gap-1.5">
                      <input
                        type="text"
                        value={resolutionNotes[pin.id] ?? pin.resolutionNote ?? ''}
                        onChange={(e) =>
                          setResolutionNotes((prev) => ({ ...prev, [pin.id]: e.target.value }))
                        }
                        placeholder="Optional note..."
                        className="flex-1 min-w-[120px] px-2.5 py-1 text-[11px] bg-[#FFF9F2] border border-slate-200 rounded-lg"
                      />
                      {(['pending', 'resolved', 'rejected'] as FeedbackPinStatus[]).map((st) => (
                        <button
                          key={st}
                          type="button"
                          onClick={() => handlePinStatus(pin, st)}
                          className={`text-[10px] font-semibold px-2 py-1 rounded-lg capitalize cursor-pointer border ${
                            pin.status === st
                              ? 'bg-[#1D1B2A] text-white border-[#1D1B2A]'
                              : 'bg-white text-[#55526B] border-slate-200 hover:bg-slate-50'
                          }`}
                        >
                          {st}
                        </button>
                      ))}
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      </section>
    </div>
  );
}
