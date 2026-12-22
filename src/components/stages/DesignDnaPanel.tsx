import { useEffect, useRef, useState } from 'react';
import {
  Check,
  Heart,
  ImagePlus,
  Palette,
  Save,
  ThumbsDown,
  ThumbsUp,
  Trash2,
  Type,
  Upload,
} from 'lucide-react';
import { DESIGN_PALETTE_PRESETS, TYPOGRAPHY_STYLES, WEBSITE_TYPES } from '../../config/websiteTypes';
import { DESIGN_PRESETS, resolveDesignImage } from '../../config/designPresets';
import {
  addDesignDnaReference,
  deleteDesignDnaReference,
  saveDesignDnaConfig,
  updateDesignDnaReference,
} from '../../lib/briefService';
import { compressImageToDataUrl } from '../../lib/imageUtils';
import type { DesignDnaItemDoc, ProjectDoc, UserProfile } from '../../types';

interface DesignDnaPanelProps {
  project: ProjectDoc;
  profile: UserProfile;
  designDnaItems: DesignDnaItemDoc[];
  onPinTarget: (targetId: string, targetLabel: string, imageSource: string) => void;
}

export function DesignDnaPanel({
  project,
  profile,
  designDnaItems,
  onPinTarget,
}: DesignDnaPanelProps) {
  const configDoc = designDnaItems.find((item) => item.id === 'config' || item.kind === 'config');
  const references = designDnaItems.filter((item) => item.kind === 'reference');

  const [paletteColors, setPaletteColors] = useState<string[]>(
    configDoc?.paletteColors?.length ? configDoc.paletteColors : ['#E9DFFF', '#D9F0FF', '#DDF4E7', '#FFF9F2']
  );
  const [typographyStyle, setTypographyStyle] = useState(
    configDoc?.typographyStyle || TYPOGRAPHY_STYLES[0].id
  );
  const [savedLayout, setSavedLayout] = useState(configDoc?.savedLayout || '');
  const [customColor, setCustomColor] = useState('#5B3DF5');
  const [savingConfig, setSavingConfig] = useState(false);
  const [configMsg, setConfigMsg] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const [uploadBusy, setUploadBusy] = useState(false);
  const [refNotes, setRefNotes] = useState<Record<string, { likes: string; dislikes: string }>>({});
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  useEffect(() => {
    if (configDoc) {
      if (configDoc.paletteColors?.length) setPaletteColors(configDoc.paletteColors);
      if (configDoc.typographyStyle) setTypographyStyle(configDoc.typographyStyle);
      if (configDoc.savedLayout) setSavedLayout(configDoc.savedLayout);
    }
  }, [configDoc]);

  const activeType = WEBSITE_TYPES[project.websiteType] || WEBSITE_TYPES.custom;

  const handleSavePreferences = async () => {
    setSavingConfig(true);
    setError(null);
    setConfigMsg(null);
    try {
      await saveDesignDnaConfig({
        projectId: project.id,
        paletteColors,
        typographyStyle,
        savedLayout,
        actor: profile,
        exists: Boolean(configDoc),
      });
      setConfigMsg('Design DNA saved for your collaborator.');
      window.setTimeout(() => setConfigMsg(null), 2500);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not save Design DNA preferences.');
    } finally {
      setSavingConfig(false);
    }
  };

  const handleAddPreset = async (presetId: string, label: string, category: string) => {
    setError(null);
    try {
      await addDesignDnaReference({
        projectId: project.id,
        title: `${label} style inspiration`,
        category,
        imageSource: presetId,
        likes: '',
        dislikes: '',
        isFavorite: false,
        actor: profile,
      });
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not add inspiration card.');
    }
  };

  const handleUploadFile = async (file: File | null) => {
    if (!file) return;
    setUploadBusy(true);
    setError(null);
    try {
      const compressed = await compressImageToDataUrl(file);
      await addDesignDnaReference({
        projectId: project.id,
        title: file.name.replace(/\.[^/.]+$/, '').slice(0, 60) || 'Uploaded Reference',
        category: 'uploaded',
        imageSource: compressed,
        likes: '',
        dislikes: '',
        isFavorite: false,
        actor: profile,
      });
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not upload image.');
    } finally {
      setUploadBusy(false);
      if (fileInputRef.current) fileInputRef.current.value = '';
    }
  };

  const handleSaveRefNote = async (item: DesignDnaItemDoc) => {
    const draft = refNotes[item.id];
    if (!draft) return;
    try {
      await updateDesignDnaReference({
        projectId: project.id,
        item,
        likes: draft.likes,
        dislikes: draft.dislikes,
      });
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not save note.');
    }
  };

  return (
    <div className="space-y-6">
      {/* Header + Palette & Typography Studio */}
      <section className="card-saas border border-[#CFC0F8]/80 rounded-2xl p-5 sm:p-6 space-y-6">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
          <div>
            <p className="text-[11px] font-semibold uppercase tracking-[0.12em] text-[#4B2E8A]">
              Stage 3 · Design DNA
            </p>
            <h2 className="font-display text-xl sm:text-2xl font-bold text-[#1D1B2A] mt-0.5">
              Your visual inspiration board
            </h2>
            <p className="text-xs sm:text-sm text-[#55526B] mt-1">
              Pick colours, font feel, layouts, and reference images so the freelancer sees your exact taste before designing.
            </p>
          </div>
          <span className="text-xs font-medium bg-[#E9DFFF] text-[#4B2E8A] px-3 py-1 rounded-full self-start sm:self-auto">
            {references.length} saved references
          </span>
        </div>

        {/* Colour Palette Selector */}
        <div className="space-y-3">
          <div className="flex items-center gap-2 text-sm font-semibold text-[#1D1B2A]">
            <Palette className="w-4 h-4 text-[#5B3DF5]" />
            Preferred colour palette
          </div>
          <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
            {DESIGN_PALETTE_PRESETS.map((preset) => {
              const active = preset.colors.every((c, idx) => paletteColors[idx] === c);
              return (
                <button
                  key={preset.id}
                  type="button"
                  onClick={() => setPaletteColors([...preset.colors])}
                  className={`rounded-xl p-3 border text-left transition-all cursor-pointer ${
                    active
                      ? 'border-[#5B3DF5] bg-[#E9DFFF]/30 ring-2 ring-[#5B3DF5]/15'
                      : 'border-slate-200 bg-white hover:border-slate-300'
                  }`}
                >
                  <div className="flex h-7 rounded-lg overflow-hidden border border-black/5 mb-2">
                    {preset.colors.map((hex) => (
                      <span key={hex} className="flex-1" style={{ backgroundColor: hex }} />
                    ))}
                  </div>
                  <div className="flex items-center justify-between text-xs font-semibold text-[#1D1B2A]">
                    <span>{preset.name}</span>
                    {active && <Check className="w-3.5 h-3.5 text-[#5B3DF5]" />}
                  </div>
                </button>
              );
            })}
          </div>

          <div className="flex flex-wrap items-center gap-2 pt-1">
            <span className="text-xs text-[#55526B]">Active swatches:</span>
            {paletteColors.map((hex, idx) => (
              <span
                key={`${hex}-${idx}`}
                className="inline-flex items-center gap-1.5 text-[11px] font-mono bg-white border border-slate-200 rounded-full pl-1 pr-2 py-0.5"
              >
                <span
                  className="w-3.5 h-3.5 rounded-full border border-black/10"
                  style={{ backgroundColor: hex }}
                />
                {hex}
              </span>
            ))}
            <label className="inline-flex items-center gap-1.5 text-xs text-[#5B3DF5] font-medium cursor-pointer ml-2">
              <input
                type="color"
                value={customColor}
                onChange={(e) => setCustomColor(e.target.value)}
                className="w-6 h-6 rounded border border-slate-200 cursor-pointer"
              />
              <button
                type="button"
                onClick={() => {
                  if (!paletteColors.includes(customColor) && paletteColors.length < 8) {
                    setPaletteColors((prev) => [...prev, customColor]);
                  }
                }}
                className="hover:underline cursor-pointer"
              >
                + Add colour
              </button>
            </label>
          </div>
        </div>

        {/* Typography Preview Selector */}
        <div className="space-y-3 pt-4 border-t border-slate-100">
          <div className="flex items-center gap-2 text-sm font-semibold text-[#1D1B2A]">
            <Type className="w-4 h-4 text-[#5B3DF5]" />
            Typography style
          </div>
          <div className="grid sm:grid-cols-2 gap-3">
            {TYPOGRAPHY_STYLES.map((style) => {
              const active = typographyStyle === style.id;
              return (
                <button
                  key={style.id}
                  type="button"
                  onClick={() => setTypographyStyle(style.id)}
                  className={`rounded-xl p-4 border text-left transition-all cursor-pointer ${
                    active
                      ? 'border-[#5B3DF5] bg-[#E9DFFF]/35'
                      : 'border-slate-200 bg-white hover:border-slate-300'
                  }`}
                >
                  <div className="flex items-center justify-between mb-1">
                    <span className="text-xs font-semibold text-[#4B2E8A]">{style.label}</span>
                    {active && <Check className="w-4 h-4 text-[#5B3DF5]" />}
                  </div>
                  <div className={`text-lg text-[#1D1B2A] leading-snug ${style.fontClass}`}>
                    Aa Bb — {project.title}
                  </div>
                  <p className="text-xs text-[#55526B] mt-1">{style.preview}</p>
                </button>
              );
            })}
          </div>
        </div>

        {/* Layout preference */}
        <div className="space-y-2.5 pt-4 border-t border-slate-100">
          <div className="text-sm font-semibold text-[#1D1B2A]">Favourite layout direction</div>
          <div className="flex flex-wrap gap-2">
            {[
              ...activeType.designs.map((d) => d.name),
              'Minimal & spacious',
              'Photo-heavy gallery',
              'Simple single-page scroll',
            ].map((layoutName) => {
              const active = savedLayout === layoutName;
              return (
                <button
                  key={layoutName}
                  type="button"
                  onClick={() => setSavedLayout(layoutName)}
                  className={`text-xs font-medium px-3.5 py-2 rounded-full border transition-colors cursor-pointer ${
                    active
                      ? 'bg-[#DDF4E7] border-[#8AD3AC] text-[#165A38]'
                      : 'bg-white border-slate-200 text-[#55526B] hover:border-[#5B3DF5]'
                  }`}
                >
                  {active && <Check className="w-3 h-3 inline mr-1" />}
                  {layoutName}
                </button>
              );
            })}
          </div>
        </div>

        {error && (
          <div className="text-xs text-rose-800 bg-rose-50 border border-rose-200 rounded-xl px-4 py-2.5">
            {error}
          </div>
        )}

        <div className="flex flex-wrap items-center justify-between gap-3 pt-2">
          <span className="text-xs font-medium text-[#165A38]">{configMsg || ''}</span>
          <button
            type="button"
            disabled={savingConfig}
            onClick={handleSavePreferences}
            className="btn-gradient-primary inline-flex items-center gap-2 px-5 py-2.5 rounded-xl text-white text-sm font-semibold disabled:opacity-50 cursor-pointer"
          >
            <Save className="w-4 h-4" />
            {savingConfig ? 'Saving...' : 'Save Design DNA'}
          </button>
        </div>
      </section>

      {/* Pick or Upload Inspiration References */}
      <section className="card-saas border border-slate-200/80 rounded-2xl p-5 sm:p-6 space-y-5">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="flex items-center gap-2.5">
            <div className="w-9 h-9 rounded-xl bg-[#D9F0FF] text-[#124F7A] flex items-center justify-center">
              <ImagePlus className="w-4 h-4" />
            </div>
            <div>
              <h3 className="font-display text-lg font-bold text-[#1D1B2A]">
                Add website inspiration
              </h3>
              <p className="text-xs text-[#55526B]">
                Save built-in example layouts or upload your own screenshots.
              </p>
            </div>
          </div>

          <div>
            <input
              ref={fileInputRef}
              type="file"
              accept="image/*"
              className="hidden"
              onChange={(e) => handleUploadFile(e.target.files?.[0] || null)}
            />
            <button
              type="button"
              disabled={uploadBusy}
              onClick={() => fileInputRef.current?.click()}
              className="btn-gradient-sky inline-flex items-center gap-2 px-4 py-2 rounded-xl text-white text-xs font-semibold cursor-pointer disabled:opacity-50"
            >
              <Upload className="w-3.5 h-3.5" />
              {uploadBusy ? 'Uploading...' : 'Upload reference image'}
            </button>
          </div>
        </div>

        {/* Built-in inspiration strip */}
        <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-2.5">
          {DESIGN_PRESETS.map((preset) => (
            <button
              key={preset.id}
              type="button"
              onClick={() => handleAddPreset(preset.id, preset.label, preset.category)}
              className={`rounded-xl overflow-hidden border text-left hover:border-[#5B3DF5] transition-all cursor-pointer bg-white ${preset.accentBorder}`}
            >
              <img
                src={preset.image}
                alt={preset.label}
                className="w-full aspect-[4/3] object-cover object-top"
              />
              <div className="px-2 py-1.5 text-[11px] font-semibold text-[#1D1B2A] truncate">
                + {preset.label}
              </div>
            </button>
          ))}
        </div>

        {/* Saved Inspiration Board */}
        <div className="pt-4 border-t border-slate-100">
          <h4 className="text-sm font-bold text-[#1D1B2A] mb-3">Saved inspiration board</h4>
          {references.length === 0 ? (
            <div className="rounded-xl border border-dashed border-slate-300 bg-[#FFF9F2] p-6 text-center text-sm text-[#55526B]">
              No inspiration saved yet. Tap any style preview above or upload your own screenshot.
            </div>
          ) : (
            <div className="grid sm:grid-cols-2 gap-4">
              {references.map((item) => {
                const draft = refNotes[item.id] || {
                  likes: item.likes || '',
                  dislikes: item.dislikes || '',
                };
                return (
                  <div
                    key={item.id}
                    className="rounded-2xl border border-slate-200 bg-white overflow-hidden flex flex-col"
                  >
                    <div className="relative aspect-[4/3] bg-slate-100">
                      <img
                        src={resolveDesignImage(item.imageSource)}
                        alt={item.title}
                        className="w-full h-full object-cover object-top"
                      />
                      <div className="absolute top-2.5 right-2.5 flex items-center gap-1.5">
                        <button
                          type="button"
                          onClick={() =>
                            updateDesignDnaReference({
                              projectId: project.id,
                              item,
                              isFavorite: !item.isFavorite,
                            })
                          }
                          aria-label="Toggle favorite"
                          className={`w-8 h-8 rounded-full flex items-center justify-center shadow-sm cursor-pointer transition-colors ${
                            item.isFavorite
                              ? 'bg-[#FFE0D6] text-[#C23B22]'
                              : 'bg-white/90 text-slate-500 hover:text-rose-500'
                          }`}
                        >
                          <Heart className={`w-4 h-4 ${item.isFavorite ? 'fill-current' : ''}`} />
                        </button>
                        <button
                          type="button"
                          onClick={() => deleteDesignDnaReference(project.id, item.id)}
                          aria-label="Remove reference"
                          className="w-8 h-8 rounded-full bg-white/90 text-slate-500 hover:text-rose-600 flex items-center justify-center shadow-sm cursor-pointer"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      </div>
                    </div>

                    <div className="p-4 space-y-2.5 flex-1 flex flex-col">
                      <div className="flex items-center justify-between gap-2">
                        <div className="font-display font-bold text-sm text-[#1D1B2A] truncate">
                          {item.title}
                        </div>
                        <button
                          type="button"
                          onClick={() => onPinTarget(item.id, item.title, item.imageSource)}
                          className="text-[11px] font-semibold px-2.5 py-1 rounded-full bg-[#D9F0FF] text-[#124F7A] hover:bg-[#C2E6FF] shrink-0 cursor-pointer"
                        >
                          Pin feedback
                        </button>
                      </div>

                      <div className="space-y-2">
                        <label className="block">
                          <span className="text-[11px] font-semibold text-[#165A38] flex items-center gap-1 mb-1">
                            <ThumbsUp className="w-3 h-3" /> What I like
                          </span>
                          <input
                            type="text"
                            value={draft.likes}
                            onChange={(e) =>
                              setRefNotes((prev) => ({
                                ...prev,
                                [item.id]: { ...draft, likes: e.target.value },
                              }))
                            }
                            placeholder="e.g., Warm photos, big Order button"
                            className="w-full px-2.5 py-1.5 text-xs bg-[#DDF4E7]/30 border border-[#B2E3C7] rounded-lg focus:outline-none focus:border-[#16794B]"
                          />
                        </label>

                        <label className="block">
                          <span className="text-[11px] font-semibold text-[#8F3520] flex items-center gap-1 mb-1">
                            <ThumbsDown className="w-3 h-3" /> What I dislike
                          </span>
                          <input
                            type="text"
                            value={draft.dislikes}
                            onChange={(e) =>
                              setRefNotes((prev) => ({
                                ...prev,
                                [item.id]: { ...draft, dislikes: e.target.value },
                              }))
                            }
                            placeholder="e.g., Too much small text"
                            className="w-full px-2.5 py-1.5 text-xs bg-[#FFE0D6]/30 border border-[#F7B9A6] rounded-lg focus:outline-none focus:border-[#C23B22]"
                          />
                        </label>
                      </div>

                      <button
                        type="button"
                        onClick={() => handleSaveRefNote(item)}
                        className="mt-auto self-end text-xs font-semibold text-[#5B3DF5] hover:underline cursor-pointer"
                      >
                        Save notes
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      </section>
    </div>
  );
}
