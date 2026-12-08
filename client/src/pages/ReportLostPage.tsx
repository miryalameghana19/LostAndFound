import { useState } from 'react';
import { Link } from 'react-router-dom';
import {
  ArrowLeft,
  ArrowRight,
  CheckCircle2,
  Plus,
  Sparkles,
  X
} from 'lucide-react';
import { AiDescriptionAssistPanel } from '@/components/ai/AiDescriptionAssistPanel';
import { LocationPicker } from '@/components/maps/LocationPicker';
import { Button } from '@/components/ui/Button';
import { FormField, inputBaseClasses } from '@/components/ui/FormField';
import { GlassCard } from '@/components/ui/GlassCard';
import { ImageUploadField } from '@/components/ui/ImageUploadField';
import { DemoNoticeBanner } from '@/components/ui/StateViews';
import { useAuth } from '@/context/AuthContext';
import { ApiError } from '@/services/apiClient';
import { reportService } from '@/services/reportService';
import { ITEM_CATEGORIES, type ItemCategory, type ItemReport } from '@/types/domain';

const STEPS = [
  { id: 1, label: 'Item Basics' },
  { id: 2, label: 'Time & Location' },
  { id: 3, label: 'Clues & Photo' },
  { id: 4, label: 'Review & Submit' }
];

const MEMORY_PROMPT_QUESTIONS = [
  'Did the item have any sticker, engraving, keychain, or protective case?',
  'Were there specific scratches, dents, or worn corners?',
  'What distinctive items or accessories were inside or attached?'
];

export function ReportLostPage() {
  const { isAuthenticated } = useAuth();
  const [step, setStep] = useState(1);

  const [itemName, setItemName] = useState('');
  const [category, setCategory] = useState<ItemCategory>('Electronics');
  const [description, setDescription] = useState('');
  const [dateLost, setDateLost] = useState('');
  const [approximateTime, setApproximateTime] = useState('');
  const [location, setLocation] = useState('');
  const [coordinates, setCoordinates] = useState<{ lat: number; lng: number } | undefined>(
    undefined
  );
  const [imageFile, setImageFile] = useState<File | null>(null);
  const [traitInput, setTraitInput] = useState('');
  const [characteristics, setCharacteristics] = useState<string[]>([]);
  const [privateOwnershipClues, setPrivateOwnershipClues] = useState('');
  const [memoryPromptNotes, setMemoryPromptNotes] = useState<Record<number, string>>({});

  const [errors, setErrors] = useState<Record<string, string>>({});
  const [submitError, setSubmitError] = useState<string | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [submittedReport, setSubmittedReport] = useState<ItemReport | null>(null);

  const validateStep = (targetStep: number): boolean => {
    const nextErrors: Record<string, string> = {};

    if (targetStep === 1) {
      if (itemName.trim().length < 2) {
        nextErrors.itemName = 'Item name must be at least 2 characters.';
      }
      if (description.trim().length < 10) {
        nextErrors.description = 'Please provide at least 10 characters describing the item.';
      }
    }

    if (targetStep === 2) {
      if (!dateLost) {
        nextErrors.dateLost = 'Date lost is required.';
      }
      if (location.trim().length < 2) {
        nextErrors.location = 'Location lost is required.';
      }
    }

    setErrors(nextErrors);
    return Object.keys(nextErrors).length === 0;
  };

  const handleNext = () => {
    if (validateStep(step)) {
      setStep((s) => Math.min(4, s + 1));
    }
  };

  const handlePrev = () => {
    setErrors({});
    setStep((s) => Math.max(1, s - 1));
  };

  const addTrait = (value: string) => {
    const trimmed = value.trim();
    if (!trimmed || characteristics.includes(trimmed)) return;
    setCharacteristics((prev) => [...prev, trimmed]);
    setTraitInput('');
  };

  const applyMemoryPrompt = (idx: number) => {
    const note = memoryPromptNotes[idx]?.trim();
    if (!note) return;
    addTrait(note);
    setMemoryPromptNotes((prev) => ({ ...prev, [idx]: '' }));
  };

  const handleSubmit = async () => {
    setSubmitError(null);
    if (!validateStep(1) || !validateStep(2)) return;

    if (!isAuthenticated) {
      setSubmitError(
        'Please sign in before submitting so your lost-item report can be securely saved to MongoDB.'
      );
      return;
    }

    setIsSubmitting(true);
    try {
      const created = await reportService.createLostItem({
        itemName: itemName.trim(),
        category,
        description: description.trim(),
        date: dateLost,
        approximateTime: approximateTime.trim() || undefined,
        location: location.trim(),
        coordinates,
        distinctiveCharacteristics: characteristics,
        privateOwnershipClues: privateOwnershipClues.trim() || undefined,
        imageFile
      });
      setSubmittedReport(created);
    } catch (err) {
      if (err instanceof ApiError) {
        setSubmitError(err.message);
      } else {
        setSubmitError('Failed to submit report. Please ensure the backend server is reachable.');
      }
    } finally {
      setIsSubmitting(false);
    }
  };

  if (submittedReport) {
    return (
      <div className="mx-auto max-w-2xl py-6">
        <GlassCard className="space-y-5 p-8 text-center">
          <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-full bg-status-success/15 text-alert-success">
            <CheckCircle2 className="h-7 w-7" aria-hidden="true" />
          </div>
          <h1 className="font-display text-2xl font-bold text-ink-primary">
            Lost Item Report Saved
          </h1>
          <p className="text-sm text-ink-secondary">
            Your report for <strong className="text-ink-primary">{submittedReport.itemName}</strong> has
            been persisted to the backend database{' '}
            {submittedReport.imageUrl ? 'with its uploaded image.' : 'without a photograph.'}
          </p>
          {submittedReport.workflowId && (
            <div className="mx-auto max-w-md rounded-md border border-status-info/40 bg-status-info/10 px-4 py-2.5 text-xs text-alert-info">
              AI Detective ran workflow <span className="font-mono">{submittedReport.workflowId}</span>{' '}
              and identified {submittedReport.matchesCreatedCount ?? 0} match candidate(s).
            </div>
          )}
          <div className="flex flex-wrap items-center justify-center gap-3 pt-2">
            <Link
              to="/dashboard"
              className="rounded-md bg-accent-primary hover:bg-accent-hover px-5 py-2.5 text-sm font-semibold text-white shadow-glow"
            >
              View in Dashboard
            </Link>
            <Link
              to="/matches"
              className="glass-panel rounded-md px-5 py-2.5 text-sm font-medium text-ink-primary hover:bg-hoverbg"
            >
              Discover Matches
            </Link>
          </div>
        </GlassCard>
      </div>
    );
  }

  return (
    <div className="mx-auto max-w-3xl space-y-6">
      <div className="space-y-2">
        <h1 className="font-display text-3xl font-bold text-ink-primary">Report Lost Item</h1>
        <p className="text-sm text-ink-secondary">
          Provide detailed characteristics so our matching pipeline can identify candidates—even
          without a photograph.
        </p>
      </div>

      {!isAuthenticated && (
        <DemoNoticeBanner
          title="Authentication Required to Save"
          message="You can step through and validate the form now, or Sign In to persist your report to MongoDB."
        />
      )}

      {/* Progress Indicator */}
      <nav aria-label="Report progress">
        <ol className="grid grid-cols-2 gap-2 sm:grid-cols-4">
          {STEPS.map((s) => {
            const active = s.id === step;
            const completed = s.id < step;
            return (
              <li
                key={s.id}
                aria-current={active ? 'step' : undefined}
                className={`rounded-md border px-3 py-2 text-xs font-medium transition ${
                  active
                    ? 'border-accent-primary bg-accent-primary text-white'
                    : completed
                      ? 'border-status-success/40 bg-status-success/10 text-alert-success'
                      : 'border-border-subtle bg-surface text-ink-muted'
                }`}
              >
                <span className="font-mono">0{s.id}.</span> {s.label}
              </li>
            );
          })}
        </ol>
      </nav>

      <GlassCard className="p-6 sm:p-8">
        {submitError && (
          <div
            role="alert"
            className="mb-5 rounded-md border border-status-danger/40 bg-status-danger/10 px-4 py-3 text-sm text-alert-danger"
          >
            {submitError}{' '}
            {!isAuthenticated && (
              <Link to="/login" className="font-semibold text-ink-primary underline">
                Go to Sign In
              </Link>
            )}
          </div>
        )}

        {step === 1 && (
          <div className="space-y-5">
            <FormField id="lost-item-name" label="Item Name" required error={errors.itemName}>
              <input
                id="lost-item-name"
                type="text"
                value={itemName}
                onChange={(e) => setItemName(e.target.value)}
                aria-invalid={Boolean(errors.itemName)}
                placeholder="e.g., Sony WH-1000XM5 Headphones"
                className={inputBaseClasses}
              />
            </FormField>

            <FormField id="lost-category" label="Item Category" required>
              <select
                id="lost-category"
                value={category}
                onChange={(e) => setCategory(e.target.value as ItemCategory)}
                className={inputBaseClasses}
              >
                {ITEM_CATEGORIES.map((cat) => (
                  <option key={cat} value={cat}>
                    {cat}
                  </option>
                ))}
              </select>
            </FormField>

            <FormField
              id="lost-description"
              label="Item Description"
              required
              error={errors.description}
              helperText="Include brand, color, material, size, and context."
            >
              <textarea
                id="lost-description"
                rows={4}
                value={description}
                onChange={(e) => setDescription(e.target.value)}
                aria-invalid={Boolean(errors.description)}
                placeholder="Describe what the item looks like and any memorable details..."
                className={inputBaseClasses}
              />
            </FormField>

            <AiDescriptionAssistPanel
              reportType="lost"
              category={category}
              itemName={itemName}
              description={description}
              location={location}
              date={dateLost}
              isAuthenticated={isAuthenticated}
              onApplyDescription={setDescription}
              onAddTraits={(traits) =>
                setCharacteristics((prev) => Array.from(new Set([...prev, ...traits])))
              }
            />
          </div>
        )}

        {step === 2 && (
          <div className="space-y-5">
            <div className="grid gap-4 sm:grid-cols-2">
              <FormField id="lost-date" label="Date Lost" required error={errors.dateLost}>
                <input
                  id="lost-date"
                  type="date"
                  value={dateLost}
                  onChange={(e) => setDateLost(e.target.value)}
                  aria-invalid={Boolean(errors.dateLost)}
                  className={inputBaseClasses}
                />
              </FormField>

              <FormField
                id="lost-time"
                label="Approximate Time Lost"
                helperText="Optional (e.g., 2:30 PM or Late Afternoon)"
              >
                <input
                  id="lost-time"
                  type="text"
                  value={approximateTime}
                  onChange={(e) => setApproximateTime(e.target.value)}
                  placeholder="e.g., 3:15 PM"
                  className={inputBaseClasses}
                />
              </FormField>
            </div>

            <LocationPicker
              id="lost-location"
              label="Location Lost"
              value={location}
              coordinates={coordinates}
              error={errors.location}
              helperText="Building, street, transit stop, or landmark. Optionally choose an approximate pin on the map."
              onChangeLocation={setLocation}
              onChangeCoordinates={setCoordinates}
            />
          </div>
        )}

        {step === 3 && (
          <div className="space-y-6">
            <ImageUploadField file={imageFile} onChange={setImageFile} />

            <div className="space-y-2">
              <label htmlFor="lost-trait-input" className="block text-sm font-medium text-ink-primary">
                Distinctive Characteristics
              </label>
              <div className="flex gap-2">
                <input
                  id="lost-trait-input"
                  type="text"
                  value={traitInput}
                  onChange={(e) => setTraitInput(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter') {
                      e.preventDefault();
                      addTrait(traitInput);
                    }
                  }}
                  placeholder="e.g., Cyan sticker inside left earcup"
                  className={inputBaseClasses}
                />
                <Button
                  variant="secondary"
                  onClick={() => addTrait(traitInput)}
                  leftIcon={<Plus className="h-4 w-4" aria-hidden="true" />}
                >
                  Add
                </Button>
              </div>

              {characteristics.length > 0 && (
                <ul className="flex flex-wrap gap-2 pt-2">
                  {characteristics.map((trait) => (
                    <li
                      key={trait}
                      className="inline-flex items-center gap-1.5 rounded-full border border-border-strong bg-accent-primary/10 px-3 py-1 text-xs font-medium text-accent-primary"
                    >
                      <span>{trait}</span>
                      <button
                        type="button"
                        onClick={() =>
                          setCharacteristics((prev) => prev.filter((item) => item !== trait))
                        }
                        aria-label={`Remove characteristic ${trait}`}
                        className="rounded-full p-0.5 hover:bg-hoverbg"
                      >
                        <X className="h-3 w-3" aria-hidden="true" />
                      </button>
                    </li>
                  ))}
                </ul>
              )}
            </div>

            {/* AI-Assisted Memory Follow-up Prompts */}
            <div className="rounded-lg border border-border-strong bg-subtle p-4 space-y-3">
              <div className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-accent-primary">
                <Sparkles className="h-4 w-4" aria-hidden="true" />
                <span>AI-Assisted Recall Prompts (Guided Questions)</span>
              </div>
              <p className="text-xs text-ink-secondary">
                Answering these prompts strengthens matching and helps generate future ownership
                verification questions.
              </p>
              <div className="space-y-3">
                {MEMORY_PROMPT_QUESTIONS.map((q, idx) => (
                  <div key={q} className="space-y-1.5">
                    <label
                      htmlFor={`memory-prompt-${idx}`}
                      className="block text-xs font-medium text-ink-primary"
                    >
                      {q}
                    </label>
                    <div className="flex gap-2">
                      <input
                        id={`memory-prompt-${idx}`}
                        type="text"
                        value={memoryPromptNotes[idx] ?? ''}
                        onChange={(e) =>
                          setMemoryPromptNotes((prev) => ({ ...prev, [idx]: e.target.value }))
                        }
                        placeholder="Add detail to distinctive clues..."
                        className={inputBaseClasses}
                      />
                      <Button
                        size="sm"
                        variant="secondary"
                        onClick={() => applyMemoryPrompt(idx)}
                      >
                        Add Clue
                      </Button>
                    </div>
                  </div>
                ))}
              </div>
            </div>

            <FormField
              id="lost-additional-info"
              label="Private Ownership Reference Clues"
              helperText="Optional confidential details used only for ownership verification, such as a serial suffix or hidden pocket contents."
            >
              <textarea
                id="lost-additional-info"
                rows={3}
                value={privateOwnershipClues}
                onChange={(e) => setPrivateOwnershipClues(e.target.value)}
                placeholder="Any extra details helpful during verification..."
                className={inputBaseClasses}
              />
            </FormField>
          </div>
        )}

        {step === 4 && (
          <div className="space-y-5">
            <h2 className="font-display text-lg font-semibold text-ink-primary">
              Review Lost Item Report
            </h2>
            <dl className="grid gap-4 rounded-lg border border-border-subtle bg-subtle p-4 sm:grid-cols-2">
              <div>
                <dt className="text-xs text-ink-muted">Item Name</dt>
                <dd className="text-sm font-medium text-ink-primary">{itemName}</dd>
              </div>
              <div>
                <dt className="text-xs text-ink-muted">Category</dt>
                <dd className="text-sm font-medium text-ink-primary">{category}</dd>
              </div>
              <div>
                <dt className="text-xs text-ink-muted">Date &amp; Time</dt>
                <dd className="text-sm text-ink-primary">
                  {dateLost} {approximateTime ? `(${approximateTime})` : ''}
                </dd>
              </div>
              <div>
                <dt className="text-xs text-ink-muted">Location</dt>
                <dd className="text-sm text-ink-primary">{location}</dd>
              </div>
              <div className="sm:col-span-2">
                <dt className="text-xs text-ink-muted">Description</dt>
                <dd className="mt-1 text-sm text-ink-secondary">{description}</dd>
              </div>
              <div>
                <dt className="text-xs text-ink-muted">Photograph</dt>
                <dd className="mt-1 text-sm text-ink-primary">
                  {imageFile ? imageFile.name : 'None attached (text-only report)'}
                </dd>
              </div>
              <div>
                <dt className="text-xs text-ink-muted">Distinctive Characteristics</dt>
                <dd className="mt-1 text-sm text-ink-secondary">
                  {characteristics.length > 0 ? characteristics.join(', ') : 'None listed'}
                </dd>
              </div>
            </dl>
          </div>
        )}

        <div className="mt-8 flex items-center justify-between border-t border-border-subtle pt-5">
          <Button
            variant="secondary"
            onClick={handlePrev}
            disabled={step === 1}
            leftIcon={<ArrowLeft className="h-4 w-4" aria-hidden="true" />}
          >
            Previous
          </Button>

          {step < 4 ? (
            <Button
              onClick={handleNext}
              rightIcon={<ArrowRight className="h-4 w-4" aria-hidden="true" />}
            >
              Next Step
            </Button>
          ) : (
            <Button
              onClick={() => void handleSubmit()}
              isLoading={isSubmitting}
              leftIcon={<CheckCircle2 className="h-4 w-4" aria-hidden="true" />}
            >
              Submit Lost Report
            </Button>
          )}
        </div>
      </GlassCard>
    </div>
  );
}
