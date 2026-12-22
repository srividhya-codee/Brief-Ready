import { useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertCircle,
  Check,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  Edit3,
  Eye,
  HelpCircle,
  ImagePlus,
  Loader2,
  Lock,
  Maximize2,
  MessageSquare,
  Reply,
  Save,
  Send,
  Sparkles,
  Trash2,
  X,
} from 'lucide-react';
import { WEBSITE_TYPES, WEBSITE_TYPE_LIST, type WebsiteTypeId } from '../../config/websiteTypes';
import {
  CORE_PROJECT_CATEGORIES,
  getReplyParentId,
  getRequirementFormConfig,
  isReplyTargetId,
  makeReplyTargetId,
  makeRequirementChoiceTargetId,
  makeRequirementCommentTargetId,
} from '../../config/requirementForms';
import {
  addComment,
  addDesignDnaReference,
  deleteDesignDnaReference,
  saveCategoryRequirementsBatch,
  saveDiscoveryChoice,
  updateProjectDetails,
} from '../../lib/briefService';
import { compressImageToDataUrl } from '../../lib/imageUtils';
import { formatTimestamp } from '../../lib/validation';
import type {
  CommentDoc,
  DesignDnaItemDoc,
  DiscoveryChoiceDoc,
  ProjectDoc,
  UserProfile,
} from '../../types';

interface BusinessDiscoveryPanelProps {
  project: ProjectDoc;
  profile: UserProfile;
  discoveryChoices: DiscoveryChoiceDoc[];
  designDnaItems?: DesignDnaItemDoc[];
  comments?: CommentDoc[];
  onGoToStage: (stage: number) => void;
}

export function BusinessDiscoveryPanel({
  project,
  profile,
  discoveryChoices,
  designDnaItems = [],
  comments = [],
  onGoToStage,
}: BusinessDiscoveryPanelProps) {
  const isClient = profile.role === 'client';
  const categoryLockedForClient =
    isClient && project.createdByRole === 'freelancer' && Boolean(project.websiteType);

  const [selectedType, setSelectedType] = useState<WebsiteTypeId>(project.websiteType || 'custom');
  const [showCategoryPicker, setShowCategoryPicker] = useState(false);
  const [activeTab, setActiveTab] = useState<'form' | 'review'>(isClient ? 'form' : 'review');

  const [fieldValues, setFieldValues] = useState<Record<string, string>>({});
  const [dirty, setDirty] = useState(false);
  const [savingForm, setSavingForm] = useState(false);
  const [saveSuccess, setSaveSuccess] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const [uploadingImage, setUploadingImage] = useState(false);
  const [imageCaption, setImageCaption] = useState('');
  const [zoomImage, setZoomImage] = useState<DesignDnaItemDoc | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const [commentDrafts, setCommentDrafts] = useState<Record<string, string>>({});
  const [replyDrafts, setReplyDrafts] = useState<Record<string, string>>({});
  const [openReplyFor, setOpenReplyFor] = useState<string | null>(null);
  const [postingTarget, setPostingTarget] = useState<string | null>(null);

  const [showQuickQuestions, setShowQuickQuestions] = useState(false);
  const [savingQuestionId, setSavingQuestionId] = useState<string | null>(null);
  const [customNotes, setCustomNotes] = useState<Record<string, string>>({});

  useEffect(() => {
    setSelectedType(project.websiteType || 'custom');
  }, [project.id, project.websiteType]);

  const formConfig = useMemo(() => getRequirementFormConfig(selectedType), [selectedType]);
  const legacyTypeConfig = WEBSITE_TYPES[selectedType] || WEBSITE_TYPES.custom;

  // Hydrate requirement field values from Firestore discoveryChoices when not dirty
  useEffect(() => {
    if (dirty) return;
    const next: Record<string, string> = {};
    for (const field of formConfig.fields) {
      if (field.kind === 'images') continue;
      const targetId = makeRequirementChoiceTargetId(formConfig.id, field.id);
      const found = discoveryChoices.find(
        (c) => c.targetKind === 'question' && c.targetId === targetId
      );
      if (found?.note) {
        next[field.id] = found.note;
      }
    }
    setFieldValues(next);
  }, [discoveryChoices, formConfig, dirty]);

  // Real product/reference images saved to Firestore designDna
  const productImages = useMemo(
    () =>
      designDnaItems.filter(
        (item) => item.kind === 'reference' && item.category === 'product_image'
      ),
    [designDnaItems]
  );

  // Organize comments & replies per requirement field
  const commentsByField = useMemo(() => {
    const repliesByParent: Record<string, CommentDoc[]> = {};
    const topByTarget: Record<string, CommentDoc[]> = {};

    const sorted = [...comments].reverse(); // oldest first inside threads
    for (const c of sorted) {
      if (isReplyTargetId(c.targetId)) {
        const pid = getReplyParentId(c.targetId);
        if (!repliesByParent[pid]) repliesByParent[pid] = [];
        repliesByParent[pid].push(c);
      } else {
        if (!topByTarget[c.targetId]) topByTarget[c.targetId] = [];
        topByTarget[c.targetId].push(c);
      }
    }

    return { topByTarget, repliesByParent };
  }, [comments]);

  const textFields = formConfig.fields.filter((f) => f.kind !== 'images');
  const completedCount = textFields.filter((f) => {
    const targetId = makeRequirementChoiceTargetId(formConfig.id, f.id);
    const saved = discoveryChoices.find(
      (c) => c.targetKind === 'question' && c.targetId === targetId
    )?.note;
    return Boolean(saved && saved.trim());
  }).length;
  const totalCount = textFields.length;
  const completionPct = totalCount > 0 ? Math.round((completedCount / totalCount) * 100) : 0;

  const handleFieldChange = (fieldId: string, val: string) => {
    setDirty(true);
    setSaveSuccess(null);
    setFieldValues((prev) => ({ ...prev, [fieldId]: val }));
  };

  const handleChangeCategory = async (nextType: WebsiteTypeId) => {
    setError(null);
    try {
      await updateProjectDetails({
        project,
        websiteType: nextType,
        currentStage: Math.max(project.currentStage || 1, 2),
        status: project.status === 'setup' ? 'discovery' : project.status,
        actor: profile,
        historyAction: 'category_updated',
        historySummary: `Updated website category to ${WEBSITE_TYPES[nextType]?.label || nextType}.`,
      });
      setSelectedType(nextType);
      setDirty(false);
      setShowCategoryPicker(false);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not update project category.');
    }
  };

  const handleSaveForm = async (e?: React.FormEvent) => {
    if (e) e.preventDefault();
    setError(null);
    setSaveSuccess(null);

    const missingRequired = formConfig.fields
      .filter((f) => f.required && f.kind !== 'images')
      .filter((f) => !(fieldValues[f.id] || '').trim());

    if (missingRequired.length > 0) {
      setError(`Please fill in required field: ${missingRequired[0].label}.`);
      return;
    }

    const entries = formConfig.fields
      .filter((f) => f.kind !== 'images')
      .map((f) => ({
        targetId: makeRequirementChoiceTargetId(formConfig.id, f.id),
        label: f.label,
        value: fieldValues[f.id] || '',
      }))
      .filter((entry) => entry.value.trim().length > 0);

    if (entries.length === 0) {
      setError('Please enter at least one requirement before saving.');
      return;
    }

    setSavingForm(true);
    try {
      const count = await saveCategoryRequirementsBatch({
        project,
        websiteType: formConfig.id,
        entries,
        actor: profile,
        summaryTitle:
          fieldValues.bakery_name ||
          fieldValues.website_purpose ||
          fieldValues.services_offered ||
          fieldValues.product_categories ||
          '',
      });
      setDirty(false);
      setSaveSuccess(`Saved ${count} requirement${count === 1 ? '' : 's'} to the shared workspace.`);
      window.setTimeout(() => setSaveSuccess(null), 4000);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not save requirements. Please try again.');
    } finally {
      setSavingForm(false);
    }
  };

  const handleUploadImage = async (file: File | undefined) => {
    if (!file) return;
    setUploadingImage(true);
    setError(null);
    try {
      const dataUrl = await compressImageToDataUrl(file);
      await addDesignDnaReference({
        projectId: project.id,
        title: imageCaption.trim() || file.name.replace(/\.[^.]+$/, '').slice(0, 80) || 'Product photo',
        category: 'product_image',
        imageSource: dataUrl,
        likes: `${formConfig.label} requirement image`,
        dislikes: '',
        isFavorite: false,
        actor: profile,
      });
      setImageCaption('');
      if (fileInputRef.current) fileInputRef.current.value = '';
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not upload image.');
    } finally {
      setUploadingImage(false);
    }
  };

  const handleRemoveImage = async (itemId: string) => {
    setError(null);
    try {
      await deleteDesignDnaReference(project.id, itemId);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not remove image.');
    }
  };

  const handlePostComment = async (fieldId: string) => {
    const body = (commentDrafts[fieldId] || '').trim();
    if (!body) return;
    const targetId = makeRequirementCommentTargetId(formConfig.id, fieldId);
    setPostingTarget(targetId);
    setError(null);
    try {
      await addComment({
        projectId: project.id,
        targetId,
        body,
        actor: profile,
      });
      setCommentDrafts((prev) => ({ ...prev, [fieldId]: '' }));
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not post comment.');
    } finally {
      setPostingTarget(null);
    }
  };

  const handlePostReply = async (parentCommentId: string) => {
    const body = (replyDrafts[parentCommentId] || '').trim();
    if (!body) return;
    const targetId = makeReplyTargetId(parentCommentId);
    setPostingTarget(targetId);
    setError(null);
    try {
      await addComment({
        projectId: project.id,
        targetId,
        body,
        actor: profile,
      });
      setReplyDrafts((prev) => ({ ...prev, [parentCommentId]: '' }));
      setOpenReplyFor(null);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not send reply.');
    } finally {
      setPostingTarget(null);
    }
  };

  const handleAnswerQuestion = async (questionId: string, answer: string) => {
    setSavingQuestionId(questionId);
    setError(null);
    try {
      await saveDiscoveryChoice({
        projectId: project.id,
        websiteType: selectedType,
        targetKind: 'question',
        targetId: questionId,
        choice: 'answered',
        note: answer,
        actor: profile,
      });
      setCustomNotes((prev) => ({ ...prev, [questionId]: answer }));
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not save answer.');
    } finally {
      setSavingQuestionId(null);
    }
  };

  return (
    <div className="space-y-6">
      {/* Category Header Card */}
      <section className={`card-saas border rounded-2xl p-5 sm:p-6 ${formConfig.accentBorder}`}>
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
          <div className="space-y-1.5">
            <div className="flex flex-wrap items-center gap-2">
              <p className={`text-[11px] font-semibold uppercase tracking-[0.12em] ${formConfig.accentText}`}>
                Stage 2 · Website Requirements
              </p>
              <span
                className={`inline-flex items-center gap-1.5 text-xs font-semibold px-3 py-0.5 rounded-full border ${formConfig.accentBg} ${formConfig.accentText} ${formConfig.accentBorder}`}
              >
                {categoryLockedForClient && <Lock className="w-3 h-3" />}
                {formConfig.label}
              </span>
            </div>
            <h2 className="font-display text-xl sm:text-2xl font-bold text-[#1D1B2A]">
              {isClient
                ? `Tell your freelancer about your ${formConfig.label} website`
                : `${formConfig.label} requirements from your client`}
            </h2>
            <p className="text-xs sm:text-sm text-[#55526B]">
              {categoryLockedForClient
                ? 'Category selected by your freelancer — your tailored requirements form is loaded below.'
                : formConfig.tagline}
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2.5 shrink-0">
            {!categoryLockedForClient && (
              <button
                type="button"
                onClick={() => setShowCategoryPicker((prev) => !prev)}
                className="px-3.5 py-2 rounded-xl bg-white border border-slate-200 text-xs font-semibold text-[#55526B] hover:text-[#1D1B2A] hover:border-slate-300 cursor-pointer"
              >
                {showCategoryPicker ? 'Hide categories' : 'Change category'}
              </button>
            )}
            <div className="inline-flex items-center rounded-xl bg-[#FFF9F2] border border-slate-200 p-1">
              <button
                type="button"
                onClick={() => setActiveTab('form')}
                className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold cursor-pointer transition-colors ${
                  activeTab === 'form'
                    ? 'bg-white text-[#1D1B2A] shadow-xs'
                    : 'text-[#55526B] hover:text-[#1D1B2A]'
                }`}
              >
                <Edit3 className="w-3.5 h-3.5" />
                {isClient ? 'Submit Form' : 'Edit Form'}
              </button>
              <button
                type="button"
                onClick={() => setActiveTab('review')}
                className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold cursor-pointer transition-colors ${
                  activeTab === 'review'
                    ? 'bg-white text-[#1D1B2A] shadow-xs'
                    : 'text-[#55526B] hover:text-[#1D1B2A]'
                }`}
              >
                <Eye className="w-3.5 h-3.5" />
                Review &amp; Comments
              </button>
            </div>
          </div>
        </div>

        {/* Completion Progress Bar */}
        <div className="mt-5 pt-4 border-t border-slate-100 flex flex-col sm:flex-row sm:items-center gap-3">
          <div className="flex-1 flex items-center gap-3">
            <div className="flex-1 h-2 bg-[#FFF9F2] border border-slate-100 rounded-full overflow-hidden">
              <div
                className="h-full rounded-full bg-[#16794B] transition-all duration-500"
                style={{ width: `${completionPct}%` }}
              />
            </div>
            <span className="text-xs font-mono font-semibold text-[#165A38] tabular-nums shrink-0">
              {completedCount}/{totalCount} saved ({completionPct}%)
            </span>
          </div>
          {productImages.length > 0 && (
            <span className="text-xs font-semibold text-[#4B2E8A] bg-[#E9DFFF] px-2.5 py-0.5 rounded-full self-start sm:self-auto">
              {productImages.length} photo{productImages.length === 1 ? '' : 's'} uploaded
            </span>
          )}
        </div>

        {/* Category Picker (hidden for clients when freelancer already chose the category) */}
        {showCategoryPicker && !categoryLockedForClient && (
          <div className="mt-5 pt-5 border-t border-slate-100 space-y-3">
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
              {CORE_PROJECT_CATEGORIES.map((cat) => {
                const isSelected = selectedType === cat.id;
                return (
                  <button
                    key={cat.id}
                    type="button"
                    onClick={() => void handleChangeCategory(cat.id)}
                    className={`text-left rounded-xl p-3.5 border-2 transition-all cursor-pointer relative ${
                      isSelected
                        ? `${cat.accentBg} ${cat.accentBorder} ring-2 ring-[#5B3DF5]/20`
                        : 'bg-white border-slate-200 hover:border-slate-300'
                    }`}
                  >
                    {isSelected && (
                      <span className="absolute top-2.5 right-2.5 w-5 h-5 rounded-full bg-[#1D1B2A] text-white flex items-center justify-center">
                        <Check className="w-3 h-3" />
                      </span>
                    )}
                    <div className="font-display font-bold text-sm text-[#1D1B2A] pr-5">
                      {cat.label}
                    </div>
                    <p className="text-[11px] text-[#55526B] mt-1 leading-snug">{cat.shortDesc}</p>
                  </button>
                );
              })}
            </div>
            <div className="flex flex-wrap items-center gap-2 text-[11px] text-[#55526B]">
              <span>Other types:</span>
              {WEBSITE_TYPE_LIST.filter(
                (t) => !['bakery', 'tailoring', 'ecommerce', 'custom'].includes(t.id)
              ).map((t) => (
                <button
                  key={t.id}
                  type="button"
                  onClick={() => void handleChangeCategory(t.id)}
                  className={`px-2.5 py-1 rounded-full border cursor-pointer ${
                    selectedType === t.id
                      ? `${t.accentBg} ${t.accentText} ${t.accentBorder} font-semibold`
                      : 'bg-white border-slate-200 hover:border-slate-300'
                  }`}
                >
                  {t.label}
                </button>
              ))}
            </div>
          </div>
        )}
      </section>

      {error && (
        <div
          role="alert"
          className="flex items-start gap-2.5 bg-rose-50 border border-rose-200 rounded-2xl px-4 py-3 text-sm text-rose-800"
        >
          <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
          <span>{error}</span>
        </div>
      )}

      {saveSuccess && (
        <div className="flex items-center gap-2.5 bg-[#DDF4E7] border border-[#B2E3C7] rounded-2xl px-4 py-3 text-sm font-medium text-[#165A38]">
          <CheckCircle2 className="w-4 h-4 shrink-0" />
          <span>{saveSuccess}</span>
        </div>
      )}

      {/* TAB 1: DYNAMIC REQUIREMENTS FORM */}
      {activeTab === 'form' && (
        <form
          onSubmit={handleSaveForm}
          className="card-saas border border-slate-200/80 rounded-2xl p-5 sm:p-7 space-y-5"
        >
          <div className="flex flex-wrap items-center justify-between gap-2 pb-4 border-b border-slate-100">
            <div>
              <h3 className="font-display text-lg sm:text-xl font-bold text-[#1D1B2A]">
                {formConfig.label} Requirements Form
              </h3>
              <p className="text-xs text-[#55526B] mt-0.5">
                Every field saved here syncs live with your {isClient ? 'freelancer' : 'client'}.
              </p>
            </div>
            {dirty && (
              <span className="text-[11px] font-semibold px-2.5 py-1 rounded-full bg-[#FFE0D6] text-[#8F3520]">
                Unsaved changes
              </span>
            )}
          </div>

          <div className="grid gap-5">
            {formConfig.fields.map((field) => {
              if (field.kind === 'images') {
                return (
                  <div
                    key={field.id}
                    className="rounded-2xl bg-[#FFF9F2] border border-slate-200/80 p-4 sm:p-5 space-y-4"
                  >
                    <div>
                      <label className="block text-sm font-bold text-[#1D1B2A]">
                        {field.label}
                      </label>
                      {field.helper && (
                        <p className="text-xs text-[#55526B] mt-0.5">{field.helper}</p>
                      )}
                    </div>

                    <div className="flex flex-col sm:flex-row gap-2.5">
                      <input
                        type="text"
                        value={imageCaption}
                        onChange={(e) => setImageCaption(e.target.value)}
                        placeholder="Optional caption (e.g., Chocolate truffle cake)"
                        className="flex-1 px-3.5 py-2.5 text-xs bg-white border border-slate-200 rounded-xl focus:outline-none focus:border-[#5B3DF5]"
                      />
                      <input
                        ref={fileInputRef}
                        type="file"
                        accept="image/*"
                        className="hidden"
                        onChange={(e) => void handleUploadImage(e.target.files?.[0])}
                      />
                      <button
                        type="button"
                        disabled={uploadingImage}
                        onClick={() => fileInputRef.current?.click()}
                        className="inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl bg-[#E9DFFF] hover:bg-[#DDD0FD] text-[#4B2E8A] text-xs font-semibold cursor-pointer disabled:opacity-50 shrink-0"
                      >
                        {uploadingImage ? (
                          <>
                            <Loader2 className="w-4 h-4 animate-spin" />
                            Uploading...
                          </>
                        ) : (
                          <>
                            <ImagePlus className="w-4 h-4" />
                            Upload image
                          </>
                        )}
                      </button>
                    </div>

                    {productImages.length > 0 && (
                      <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 gap-3">
                        {productImages.map((img) => (
                          <div
                            key={img.id}
                            className="group relative rounded-xl overflow-hidden bg-white border border-slate-200"
                          >
                            <div className="aspect-square overflow-hidden bg-slate-100">
                              <img
                                src={img.imageSource}
                                alt={img.title}
                                className="w-full h-full object-cover"
                              />
                            </div>
                            <div className="px-2.5 py-1.5 text-[11px] font-medium text-[#1D1B2A] truncate">
                              {img.title}
                            </div>
                            <div className="absolute top-1.5 right-1.5 flex gap-1 opacity-100 sm:opacity-0 sm:group-hover:opacity-100 transition-opacity">
                              <button
                                type="button"
                                onClick={() => setZoomImage(img)}
                                aria-label="View full image"
                                className="w-7 h-7 rounded-lg bg-white/90 text-[#1D1B2A] flex items-center justify-center shadow-sm cursor-pointer"
                              >
                                <Maximize2 className="w-3.5 h-3.5" />
                              </button>
                              <button
                                type="button"
                                onClick={() => void handleRemoveImage(img.id)}
                                aria-label="Remove image"
                                className="w-7 h-7 rounded-lg bg-white/90 text-rose-600 flex items-center justify-center shadow-sm cursor-pointer"
                              >
                                <Trash2 className="w-3.5 h-3.5" />
                              </button>
                            </div>
                          </div>
                        ))}
                      </div>
                    )}
                  </div>
                );
              }

              const value = fieldValues[field.id] || '';

              return (
                <div key={field.id} className="space-y-1.5">
                  <label
                    htmlFor={`req-field-${field.id}`}
                    className="block text-sm font-bold text-[#1D1B2A]"
                  >
                    {field.label}{' '}
                    {field.required && <span className="text-rose-600">*</span>}
                  </label>
                  {field.helper && (
                    <p className="text-xs text-[#55526B]">{field.helper}</p>
                  )}

                  {field.kind === 'select' && field.options ? (
                    <div className="space-y-2.5">
                      <div className="flex flex-wrap gap-2">
                        {field.options.map((opt) => {
                          const picked = value === opt;
                          return (
                            <button
                              key={opt}
                              type="button"
                              onClick={() => handleFieldChange(field.id, opt)}
                              className={`text-xs font-semibold px-3.5 py-2 rounded-xl border transition-all cursor-pointer ${
                                picked
                                  ? 'bg-[#DDF4E7] border-[#8AD3AC] text-[#165A38]'
                                  : 'bg-[#FFF9F2] border-slate-200 text-[#55526B] hover:border-[#5B3DF5] hover:text-[#1D1B2A]'
                              }`}
                            >
                              {picked && <Check className="w-3 h-3 inline mr-1" />}
                              {opt}
                            </button>
                          );
                        })}
                      </div>
                      <input
                        id={`req-field-${field.id}`}
                        type="text"
                        maxLength={field.maxLength || 1000}
                        value={value}
                        onChange={(e) => handleFieldChange(field.id, e.target.value)}
                        placeholder="Or add specific details (e.g., delivery within 10km, 10 AM – 8 PM)"
                        className="w-full px-3.5 py-2.5 text-xs bg-white border border-slate-200 rounded-xl text-[#1D1B2A] focus:outline-none focus:border-[#5B3DF5]"
                      />
                    </div>
                  ) : field.kind === 'text' ? (
                    <input
                      id={`req-field-${field.id}`}
                      type="text"
                      required={field.required}
                      maxLength={field.maxLength || 200}
                      value={value}
                      onChange={(e) => handleFieldChange(field.id, e.target.value)}
                      placeholder={field.placeholder}
                      className="w-full px-4 py-3 text-sm bg-[#FFF9F2] border border-slate-200 rounded-xl text-[#1D1B2A] focus:outline-none focus:border-[#5B3DF5] focus:ring-2 focus:ring-[#E9DFFF]"
                    />
                  ) : (
                    <textarea
                      id={`req-field-${field.id}`}
                      rows={3}
                      required={field.required}
                      maxLength={field.maxLength || 1000}
                      value={value}
                      onChange={(e) => handleFieldChange(field.id, e.target.value)}
                      placeholder={field.placeholder}
                      className="w-full px-4 py-3 text-sm bg-[#FFF9F2] border border-slate-200 rounded-xl text-[#1D1B2A] focus:outline-none focus:border-[#5B3DF5] focus:ring-2 focus:ring-[#E9DFFF] resize-y"
                    />
                  )}
                </div>
              );
            })}
          </div>

          <div className="pt-4 border-t border-slate-100 flex flex-wrap items-center justify-between gap-3">
            <button
              type="button"
              onClick={() => setActiveTab('review')}
              className="px-4 py-2.5 rounded-xl bg-white border border-slate-200 text-xs font-semibold text-[#55526B] hover:text-[#1D1B2A] cursor-pointer"
            >
              View shared summary &amp; comments
            </button>

            <div className="flex flex-wrap items-center gap-2.5">
              <button
                type="submit"
                disabled={savingForm}
                className="btn-gradient-mint inline-flex items-center gap-2 px-6 py-3 rounded-xl text-white text-sm font-semibold disabled:opacity-50 cursor-pointer"
              >
                {savingForm ? (
                  <>
                    <Loader2 className="w-4 h-4 animate-spin" />
                    Saving...
                  </>
                ) : (
                  <>
                    <Save className="w-4 h-4" />
                    {isClient ? 'Submit requirements' : 'Save requirements'}
                  </>
                )}
              </button>
              <button
                type="button"
                onClick={() => onGoToStage(3)}
                className="px-4 py-3 rounded-xl bg-[#E9DFFF] text-[#4B2E8A] text-sm font-semibold hover:bg-[#DDD0FC] transition-colors cursor-pointer"
              >
                Next: Design DNA &rarr;
              </button>
            </div>
          </div>
        </form>
      )}

      {/* TAB 2: SHARED REVIEW SUMMARY + THREADED COMMENTS */}
      {activeTab === 'review' && (
        <div className="space-y-4">
          <div className="card-saas border border-[#CFC0F8]/70 rounded-2xl p-5 sm:p-6 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div>
              <h3 className="font-display text-lg font-bold text-[#1D1B2A]">
                Shared Requirements Review
              </h3>
              <p className="text-xs text-[#55526B] mt-0.5">
                {isClient
                  ? 'Review what you submitted and reply directly to any question from your freelancer.'
                  : 'Read your client’s submitted details and leave questions directly underneath each section.'}
              </p>
            </div>
            <button
              type="button"
              onClick={() => setActiveTab('form')}
              className="self-start sm:self-auto px-4 py-2 rounded-xl bg-[#E9DFFF] text-[#4B2E8A] text-xs font-semibold hover:bg-[#DDD0FD] cursor-pointer shrink-0"
            >
              {isClient ? 'Edit my answers' : 'Edit requirements'}
            </button>
          </div>

          <div className="grid gap-4">
            {formConfig.fields.map((field) => {
              const commentTargetId = makeRequirementCommentTargetId(formConfig.id, field.id);
              const thread = commentsByField.topByTarget[commentTargetId] || [];

              if (field.kind === 'images') {
                return (
                  <section
                    key={field.id}
                    className="card-saas border border-slate-200/80 rounded-2xl p-5 space-y-4"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <h4 className="font-display text-base font-bold text-[#1D1B2A]">
                        {field.label}
                      </h4>
                      <span className="text-xs font-semibold text-[#4B2E8A] bg-[#E9DFFF] px-2.5 py-0.5 rounded-full">
                        {productImages.length} uploaded
                      </span>
                    </div>
                    {productImages.length === 0 ? (
                      <p className="text-xs text-[#55526B] italic">No images uploaded yet.</p>
                    ) : (
                      <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                        {productImages.map((img) => (
                          <button
                            key={img.id}
                            type="button"
                            onClick={() => setZoomImage(img)}
                            className="group rounded-xl overflow-hidden border border-slate-200 bg-white text-left cursor-pointer"
                          >
                            <div className="aspect-square overflow-hidden bg-slate-100">
                              <img
                                src={img.imageSource}
                                alt={img.title}
                                className="w-full h-full object-cover transition-transform group-hover:scale-105"
                              />
                            </div>
                            <div className="px-2.5 py-1.5 text-[11px] font-medium text-[#1D1B2A] truncate">
                              {img.title}
                            </div>
                          </button>
                        ))}
                      </div>
                    )}
                  </section>
                );
              }

              const targetId = makeRequirementChoiceTargetId(formConfig.id, field.id);
              const savedDoc = discoveryChoices.find(
                (c) => c.targetKind === 'question' && c.targetId === targetId
              );
              const hasValue = Boolean(savedDoc?.note?.trim());

              return (
                <section
                  key={field.id}
                  className={`card-saas border rounded-2xl p-5 space-y-3.5 ${
                    hasValue ? 'border-[#B2E3C7]/90' : 'border-slate-200/80'
                  }`}
                >
                  <div className="flex flex-wrap items-start justify-between gap-2">
                    <h4 className="font-display text-base font-bold text-[#1D1B2A]">
                      {field.label}
                    </h4>
                    <div className="flex items-center gap-2">
                      {hasValue ? (
                        <span className="inline-flex items-center gap-1 text-[11px] font-semibold text-[#165A38] bg-[#DDF4E7] px-2.5 py-0.5 rounded-full">
                          <Check className="w-3 h-3" />
                          Submitted
                        </span>
                      ) : (
                        <span className="text-[11px] font-medium text-[#55526B] bg-[#FFF9F2] border border-slate-200 px-2.5 py-0.5 rounded-full">
                          Pending
                        </span>
                      )}
                      {savedDoc?.updatedAt ? (
                        <span className="text-[10px] text-[#55526B]">
                          {formatTimestamp(savedDoc.updatedAt)}
                        </span>
                      ) : null}
                    </div>
                  </div>

                  {hasValue ? (
                    <div className="rounded-xl bg-[#FFF9F2] border border-slate-200/70 p-3.5 text-sm text-[#1D1B2A] whitespace-pre-wrap leading-relaxed">
                      {savedDoc!.note}
                    </div>
                  ) : (
                    <p className="text-xs text-[#55526B] italic">
                      Not submitted yet.
                    </p>
                  )}

                  {/* Comments & Replies Thread */}
                  <div className="pt-3 border-t border-slate-100 space-y-3">
                    {thread.length > 0 && (
                      <div className="space-y-2.5">
                        {thread.map((comment) => {
                          const replies = commentsByField.repliesByParent[comment.id] || [];
                          const isClientComment = comment.authorRole === 'client';
                          return (
                            <div key={comment.id} className="space-y-2">
                              <div
                                className={`rounded-xl p-3 border text-xs ${
                                  isClientComment
                                    ? 'bg-[#DDF4E7]/40 border-[#B2E3C7]'
                                    : 'bg-[#E9DFFF]/40 border-[#CFC0F8]'
                                }`}
                              >
                                <div className="flex items-center justify-between gap-2 mb-1">
                                  <span className="font-bold text-[#1D1B2A]">
                                    {comment.authorName}{' '}
                                    <span className="font-normal capitalize text-[#55526B]">
                                      ({comment.authorRole})
                                    </span>
                                  </span>
                                  <span className="text-[10px] text-[#55526B]">
                                    {formatTimestamp(comment.createdAt)}
                                  </span>
                                </div>
                                <p className="text-[#1D1B2A] leading-relaxed whitespace-pre-wrap">
                                  {comment.body}
                                </p>
                                <button
                                  type="button"
                                  onClick={() =>
                                    setOpenReplyFor((prev) =>
                                      prev === comment.id ? null : comment.id
                                    )
                                  }
                                  className="mt-1.5 inline-flex items-center gap-1 text-[11px] font-semibold text-[#4B2E8A] hover:underline cursor-pointer"
                                >
                                  <Reply className="w-3 h-3" />
                                  Reply
                                </button>
                              </div>

                              {/* Replies */}
                              {replies.length > 0 && (
                                <div className="ml-5 pl-3 border-l-2 border-slate-200 space-y-2">
                                  {replies.map((r) => (
                                    <div
                                      key={r.id}
                                      className={`rounded-xl p-2.5 border text-xs ${
                                        r.authorRole === 'client'
                                          ? 'bg-[#DDF4E7]/30 border-[#B2E3C7]/70'
                                          : 'bg-[#E9DFFF]/30 border-[#CFC0F8]/70'
                                      }`}
                                    >
                                      <div className="flex items-center justify-between gap-2 mb-0.5">
                                        <span className="font-semibold text-[#1D1B2A]">
                                          {r.authorName}{' '}
                                          <span className="font-normal capitalize text-[#55526B]">
                                            ({r.authorRole})
                                          </span>
                                        </span>
                                        <span className="text-[10px] text-[#55526B]">
                                          {formatTimestamp(r.createdAt)}
                                        </span>
                                      </div>
                                      <p className="text-[#1D1B2A] whitespace-pre-wrap">{r.body}</p>
                                    </div>
                                  ))}
                                </div>
                              )}

                              {openReplyFor === comment.id && (
                                <div className="ml-5 flex gap-2">
                                  <input
                                    type="text"
                                    value={replyDrafts[comment.id] || ''}
                                    onChange={(e) =>
                                      setReplyDrafts((prev) => ({
                                        ...prev,
                                        [comment.id]: e.target.value,
                                      }))
                                    }
                                    onKeyDown={(e) => {
                                      if (e.key === 'Enter') {
                                        e.preventDefault();
                                        void handlePostReply(comment.id);
                                      }
                                    }}
                                    placeholder={`Reply to ${comment.authorName}...`}
                                    className="flex-1 px-3 py-2 text-xs bg-white border border-slate-200 rounded-xl focus:outline-none focus:border-[#5B3DF5]"
                                  />
                                  <button
                                    type="button"
                                    disabled={
                                      postingTarget === makeReplyTargetId(comment.id) ||
                                      !(replyDrafts[comment.id] || '').trim()
                                    }
                                    onClick={() => void handlePostReply(comment.id)}
                                    className="px-3.5 py-2 rounded-xl bg-[#5B3DF5] text-white text-xs font-semibold disabled:opacity-50 cursor-pointer shrink-0"
                                  >
                                    Send reply
                                  </button>
                                </div>
                              )}
                            </div>
                          );
                        })}
                      </div>
                    )}

                    {/* New Comment Input */}
                    <div className="flex gap-2">
                      <div className="relative flex-1">
                        <MessageSquare className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                        <input
                          type="text"
                          value={commentDrafts[field.id] || ''}
                          onChange={(e) =>
                            setCommentDrafts((prev) => ({ ...prev, [field.id]: e.target.value }))
                          }
                          onKeyDown={(e) => {
                            if (e.key === 'Enter') {
                              e.preventDefault();
                              void handlePostComment(field.id);
                            }
                          }}
                          placeholder={
                            isClient
                              ? `Add a note about ${field.label.toLowerCase()}...`
                              : `Ask a question or comment on ${field.label.toLowerCase()}...`
                          }
                          className="w-full pl-9 pr-3 py-2 text-xs bg-[#FFF9F2] border border-slate-200 rounded-xl focus:outline-none focus:border-[#5B3DF5]"
                        />
                      </div>
                      <button
                        type="button"
                        disabled={
                          postingTarget === commentTargetId ||
                          !(commentDrafts[field.id] || '').trim()
                        }
                        onClick={() => void handlePostComment(field.id)}
                        className="inline-flex items-center gap-1 px-3.5 py-2 rounded-xl bg-[#FFE0D6] text-[#8F3520] hover:bg-[#FBD1C3] text-xs font-semibold disabled:opacity-50 cursor-pointer shrink-0"
                      >
                        <Send className="w-3.5 h-3.5" />
                        Comment
                      </button>
                    </div>
                  </div>
                </section>
              );
            })}
          </div>
        </div>
      )}

      {/* Optional Quick Discovery Questions (preserved for Stage 5 AI Brief Intelligence) */}
      <section className="card-saas border border-slate-200/80 rounded-2xl overflow-hidden">
        <button
          type="button"
          onClick={() => setShowQuickQuestions((prev) => !prev)}
          className="w-full px-5 py-4 flex items-center justify-between gap-3 text-left hover:bg-[#FFF9F2]/60 cursor-pointer"
        >
          <div className="flex items-center gap-2.5">
            <div className="w-8 h-8 rounded-xl bg-[#FFE0D6] text-[#8F3520] flex items-center justify-center shrink-0">
              <HelpCircle className="w-4 h-4" />
            </div>
            <div>
              <h3 className="font-display text-sm sm:text-base font-bold text-[#1D1B2A]">
                Quick {legacyTypeConfig.label} check-in questions (optional)
              </h3>
              <p className="text-[11px] text-[#55526B]">
                Extra multiple-choice questions to strengthen AI Brief Intelligence in Stage 5.
              </p>
            </div>
          </div>
          {showQuickQuestions ? (
            <ChevronUp className="w-4 h-4 text-[#55526B]" />
          ) : (
            <ChevronDown className="w-4 h-4 text-[#55526B]" />
          )}
        </button>

        {showQuickQuestions && (
          <div className="px-5 pb-5 pt-2 border-t border-slate-100 grid gap-3.5">
            {legacyTypeConfig.questions.map((q) => {
              const existing = discoveryChoices.find(
                (c) => c.targetKind === 'question' && c.targetId === q.id
              );
              const currentVal = customNotes[q.id] ?? existing?.note ?? '';
              return (
                <div
                  key={q.id}
                  className="rounded-xl border border-slate-200/80 bg-[#FFF9F2]/60 p-4 space-y-2.5"
                >
                  <div className="flex items-start justify-between gap-3">
                    <p className="text-sm font-semibold text-[#1D1B2A]">{q.prompt}</p>
                    <span className="text-[10px] font-semibold uppercase tracking-wider px-2 py-0.5 rounded-full bg-white border border-slate-200 text-[#55526B] shrink-0">
                      {q.priority}
                    </span>
                  </div>
                  <div className="flex flex-wrap gap-2">
                    {q.options.map((opt) => {
                      const selected = currentVal === opt;
                      return (
                        <button
                          key={opt}
                          type="button"
                          disabled={savingQuestionId === q.id}
                          onClick={() => void handleAnswerQuestion(q.id, opt)}
                          className={`text-xs font-medium px-3 py-1.5 rounded-full border transition-colors cursor-pointer ${
                            selected
                              ? 'bg-[#DDF4E7] border-[#8AD3AC] text-[#165A38]'
                              : 'bg-white border-slate-200 text-[#55526B] hover:border-[#5B3DF5]'
                          }`}
                        >
                          {selected && <Check className="w-3 h-3 inline mr-1" />}
                          {opt}
                        </button>
                      );
                    })}
                  </div>
                </div>
              );
            })}

            <div className="rounded-xl bg-[#E9DFFF]/50 border border-[#CFC0F8] p-3.5 flex items-start gap-2 text-xs text-[#4B2E8A]">
              <Sparkles className="w-4 h-4 shrink-0 mt-0.5" />
              <span>
                All saved answers and requirement fields automatically feed Stage 5 AI Brief Intelligence.
              </span>
            </div>
          </div>
        )}
      </section>

      {/* Lightbox for uploaded product/reference images */}
      {zoomImage && (
        <div
          className="fixed inset-0 z-50 bg-[#1D1B2A]/75 backdrop-blur-sm flex items-center justify-center p-4"
          role="dialog"
          aria-modal="true"
          onClick={() => setZoomImage(null)}
        >
          <div
            className="max-w-3xl w-full bg-white rounded-3xl overflow-hidden shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="px-5 py-3.5 border-b border-slate-100 flex items-center justify-between gap-3">
              <div>
                <h4 className="font-display font-bold text-base text-[#1D1B2A]">
                  {zoomImage.title}
                </h4>
                <p className="text-xs text-[#55526B]">
                  Uploaded by {zoomImage.createdByName} ({zoomImage.createdByRole})
                </p>
              </div>
              <button
                type="button"
                onClick={() => setZoomImage(null)}
                aria-label="Close image"
                className="p-2 rounded-xl text-[#55526B] hover:bg-slate-100 cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
            <div className="bg-slate-100 max-h-[70vh] overflow-auto flex items-center justify-center">
              <img src={zoomImage.imageSource} alt={zoomImage.title} className="max-w-full h-auto block" />
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
