import { useEffect, useState, type FormEvent } from 'react';
import { Link, useParams } from 'react-router-dom';
import { ArrowLeft, CheckCircle2, Clock, Plus, ShieldCheck, Trash2, X } from 'lucide-react';
import { AiDescriptionAssistPanel } from '@/components/ai/AiDescriptionAssistPanel';
import { LocationPicker } from '@/components/maps/LocationPicker';
import { Button } from '@/components/ui/Button';
import { FormField, inputBaseClasses } from '@/components/ui/FormField';
import { GlassCard } from '@/components/ui/GlassCard';
import { ImageUploadField } from '@/components/ui/ImageUploadField';
import { ErrorState, LoadingState } from '@/components/ui/StateViews';
import { useAuth } from '@/context/AuthContext';
import { ApiError } from '@/services/apiClient';
import { reportService } from '@/services/reportService';
import { ITEM_CATEGORIES, type ItemCategory, type ItemReport } from '@/types/domain';

export function EditReportPage() {
  const { reportType = 'lost', id = '' } = useParams<{ reportType: 'lost' | 'found'; id: string }>();
  const { user, isAuthenticated } = useAuth();
  const normalizedType: 'lost' | 'found' = reportType === 'found' ? 'found' : 'lost';

  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [report, setReport] = useState<ItemReport | null>(null);

  const [itemName, setItemName] = useState('');
  const [category, setCategory] = useState<ItemCategory>('Electronics');
  const [description, setDescription] = useState('');
  const [date, setDate] = useState('');
  const [approximateTime, setApproximateTime] = useState('');
  const [location, setLocation] = useState('');
  const [coordinates, setCoordinates] = useState<{ lat: number; lng: number } | undefined>(undefined);
  const [characteristics, setCharacteristics] = useState<string[]>([]);
  const [traitInput, setTraitInput] = useState('');
  const [privateCluesUpdate, setPrivateCluesUpdate] = useState('');
  const [imageFile, setImageFile] = useState<File | null>(null);
  const [removeExistingImage, setRemoveExistingImage] = useState(false);

  const [errors, setErrors] = useState<Record<string, string>>({});
  const [saving, setSaving] = useState(false);
  const [saveError, setSaveError] = useState<string | null>(null);
  const [saveSuccess, setSaveSuccess] = useState<string | null>(null);

  useEffect(() => {
    let active = true;
    setLoading(true);
    setLoadError(null);

    const fetchFn =
      normalizedType === 'found'
        ? reportService.getFoundItem(id)
        : reportService.getLostItem(id);

    fetchFn
      .then((item) => {
        if (!active) return;
        if (user && item.userId !== user.id && user.role !== 'admin') {
          setLoadError('You are not authorized to edit another user’s report.');
          return;
        }
        setReport(item);
        setItemName(item.itemName);
        setCategory(item.category);
        setDescription(item.description);
        setDate(item.dateReported ? item.dateReported.slice(0, 10) : '');
        setApproximateTime(item.approximateTime ?? '');
        setLocation(item.location);
        if (item.coordinates?.coordinates?.length === 2) {
          setCoordinates({
            lat: item.coordinates.coordinates[1],
            lng: item.coordinates.coordinates[0]
          });
        }
        setCharacteristics(item.distinctiveCharacteristics ?? []);
      })
      .catch((err) => {
        if (!active) return;
        setLoadError(err instanceof Error ? err.message : 'Unable to load report details.');
      })
      .finally(() => {
        if (active) setLoading(false);
      });

    return () => {
      active = false;
    };
  }, [id, normalizedType, user]);

  const validate = (): boolean => {
    const nextErrors: Record<string, string> = {};
    if (itemName.trim().length < 2) nextErrors.itemName = 'Item name must be at least 2 characters.';
    if (description.trim().length < 10) {
      nextErrors.description = 'Description must be at least 10 characters.';
    }
    if (!date) nextErrors.date = 'Date is required.';
    if (location.trim().length < 2) nextErrors.location = 'Location is required.';
    setErrors(nextErrors);
    return Object.keys(nextErrors).length === 0;
  };

  const addTrait = () => {
    const trimmed = traitInput.trim();
    if (!trimmed || characteristics.includes(trimmed)) return;
    setCharacteristics((prev) => [...prev, trimmed]);
    setTraitInput('');
  };

  const handleSave = async (e: FormEvent) => {
    e.preventDefault();
    setSaveError(null);
    setSaveSuccess(null);
    if (!validate()) return;

    setSaving(true);
    try {
      const payload = {
        itemName: itemName.trim(),
        category,
        description: description.trim(),
        date,
        approximateTime: approximateTime.trim() || undefined,
        location: location.trim(),
        coordinates,
        distinctiveCharacteristics: characteristics,
        ...(privateCluesUpdate.trim()
          ? { privateOwnershipClues: privateCluesUpdate.trim() }
          : {}),
        imageFile: imageFile ?? undefined,
        removeImage: removeExistingImage && !imageFile
      };

      const res =
        normalizedType === 'found'
          ? await reportService.updateFoundItem(id, payload)
          : await reportService.updateLostItem(id, payload);

      setReport(res.item);
      setImageFile(null);
      setRemoveExistingImage(false);
      setPrivateCluesUpdate('');
      setSaveSuccess(
        res.materialChange
          ? 'Report changes saved. Outdated AI analysis and candidate matches are being refreshed.'
          : 'Report updates saved successfully.'
      );
    } catch (err) {
      setSaveError(
        err instanceof ApiError
          ? err.message
          : 'Unable to save report updates right now. Please try again.'
      );
    } finally {
      setSaving(false);
    }
  };

  if (loading) return <LoadingState message="Loading published report for editing..." />;
  if (loadError || !report) {
    return (
      <ErrorState
        title="Cannot Edit Report"
        message={loadError || 'Report not found.'}
        action={
          <Link
            to="/dashboard"
            className="rounded-md bg-accent-primary hover:bg-accent-hover px-4 py-2 text-sm font-medium text-white"
          >
            Back to Dashboard
          </Link>
        }
      />
    );
  }

  return (
    <div className="mx-auto max-w-3xl space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <Link
          to="/dashboard"
          className="inline-flex items-center gap-1.5 text-sm text-ink-secondary hover:text-ink-primary"
        >
          <ArrowLeft className="h-4 w-4" aria-hidden="true" />
          <span>Back to Dashboard</span>
        </Link>
        <span className="text-xs text-ink-muted">
          Last updated: {new Date(report.updatedAt).toLocaleString()}
        </span>
      </div>

      <div className="space-y-1">
        <h1 className="font-display text-3xl font-bold text-ink-primary">
          Edit {normalizedType === 'lost' ? 'Lost' : 'Found'} Report
        </h1>
        <p className="text-sm text-ink-secondary">
          Material updates invalidate stale AI scores and trigger a refreshed match scan.
        </p>
      </div>

      {saveSuccess && (
        <div
          role="status"
          className="flex items-center gap-2.5 rounded-lg border border-status-success/40 bg-status-success/10 px-4 py-3 text-sm text-alert-success"
        >
          <CheckCircle2 className="h-4 w-4 shrink-0" aria-hidden="true" />
          <span>{saveSuccess}</span>
        </div>
      )}

      {saveError && (
        <div
          role="alert"
          className="rounded-lg border border-status-danger/40 bg-status-danger/10 px-4 py-3 text-sm text-alert-danger"
        >
          {saveError}
        </div>
      )}

      <GlassCard className="p-6 sm:p-8">
        <form onSubmit={(e) => void handleSave(e)} noValidate className="space-y-5">
          <div className="grid gap-4 sm:grid-cols-2">
            <FormField id="edit-item-name" label="Item Name" required error={errors.itemName}>
              <input
                id="edit-item-name"
                type="text"
                value={itemName}
                onChange={(e) => setItemName(e.target.value)}
                className={inputBaseClasses}
              />
            </FormField>

            <FormField id="edit-category" label="Category" required>
              <select
                id="edit-category"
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
          </div>

          <FormField id="edit-description" label="Description" required error={errors.description}>
            <textarea
              id="edit-description"
              rows={4}
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              className={inputBaseClasses}
            />
          </FormField>

          <AiDescriptionAssistPanel
            reportType={normalizedType}
            category={category}
            itemName={itemName}
            description={description}
            location={location}
            date={date}
            isAuthenticated={isAuthenticated}
            onApplyDescription={setDescription}
            onAddTraits={(traits) =>
              setCharacteristics((prev) => Array.from(new Set([...prev, ...traits])))
            }
          />

          <div className="grid gap-4 sm:grid-cols-2">
            <FormField
              id="edit-date"
              label={normalizedType === 'lost' ? 'Date Lost' : 'Date Found'}
              required
              error={errors.date}
            >
              <input
                id="edit-date"
                type="date"
                value={date}
                onChange={(e) => setDate(e.target.value)}
                className={inputBaseClasses}
              />
            </FormField>

            <FormField id="edit-time" label="Approximate Time">
              <input
                id="edit-time"
                type="text"
                value={approximateTime}
                onChange={(e) => setApproximateTime(e.target.value)}
                placeholder="e.g., 3:15 PM"
                className={inputBaseClasses}
              />
            </FormField>
          </div>

          <LocationPicker
            id="edit-location"
            label={normalizedType === 'lost' ? 'Location Lost' : 'Location Found'}
            value={location}
            coordinates={coordinates}
            error={errors.location}
            onChangeLocation={setLocation}
            onChangeCoordinates={setCoordinates}
          />

          <div className="space-y-3">
            {report.imageUrl && !removeExistingImage && !imageFile && (
              <div className="flex flex-wrap items-center justify-between gap-3 rounded-lg border border-border-subtle bg-subtle p-3">
                <div className="flex items-center gap-3">
                  <img
                    src={report.imageUrl}
                    alt={report.itemName}
                    className="h-14 w-14 rounded-md object-cover border border-border-subtle"
                  />
                  <div>
                    <p className="text-xs font-semibold text-ink-primary">Current Photograph</p>
                    <p className="text-xs text-ink-muted">Upload a new file below to replace it.</p>
                  </div>
                </div>
                <Button
                  variant="danger"
                  size="sm"
                  onClick={() => setRemoveExistingImage(true)}
                  leftIcon={<Trash2 className="h-3.5 w-3.5" aria-hidden="true" />}
                >
                  Remove Photo
                </Button>
              </div>
            )}

            {removeExistingImage && (
              <div className="flex items-center justify-between rounded-md border border-status-warning/40 bg-status-warning/10 px-3 py-2 text-xs text-alert-warning">
                <span>Current photograph will be removed when you save.</span>
                <button
                  type="button"
                  onClick={() => setRemoveExistingImage(false)}
                  className="font-semibold underline"
                >
                  Undo
                </button>
              </div>
            )}

            <ImageUploadField
              file={imageFile}
              onChange={(nextFile) => {
                setImageFile(nextFile);
                if (nextFile) setRemoveExistingImage(false);
              }}
              label="Replace or Add Photograph (Optional)"
            />
          </div>

          <div className="space-y-2">
            <label htmlFor="edit-trait-input" className="block text-sm font-medium text-ink-primary">
              Distinctive Characteristics
            </label>
            <div className="flex gap-2">
              <input
                id="edit-trait-input"
                type="text"
                value={traitInput}
                onChange={(e) => setTraitInput(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter') {
                    e.preventDefault();
                    addTrait();
                  }
                }}
                placeholder="Add identifying feature..."
                className={inputBaseClasses}
              />
              <Button
                variant="secondary"
                onClick={addTrait}
                leftIcon={<Plus className="h-4 w-4" aria-hidden="true" />}
              >
                Add
              </Button>
            </div>
            {characteristics.length > 0 && (
              <ul className="flex flex-wrap gap-2 pt-1">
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
                    >
                      <X className="h-3 w-3" aria-hidden="true" />
                    </button>
                  </li>
                ))}
              </ul>
            )}
          </div>

          <FormField
            id="edit-private-clues"
            label="Update Private Ownership Clues (Confidential)"
            helperText={
              report.hasPrivateClues
                ? 'Existing confidential clues are protected and hidden from display. Leave blank to keep them unchanged, or enter updated clues to replace them.'
                : 'Optional private details kept hidden from public endpoints and used only for verification.'
            }
          >
            <div className="space-y-1.5">
              <div className="flex items-center gap-1.5 text-xs text-ink-muted">
                <ShieldCheck className="h-3.5 w-3.5 text-accent-cyan" aria-hidden="true" />
                <span>Private clues are never exposed publicly or in match previews.</span>
              </div>
              <textarea
                id="edit-private-clues"
                rows={2}
                value={privateCluesUpdate}
                onChange={(e) => setPrivateCluesUpdate(e.target.value)}
                placeholder="Optional: enter new confidential verification clues..."
                className={inputBaseClasses}
              />
            </div>
          </FormField>

          <div className="flex flex-wrap items-center justify-end gap-3 border-t border-border-subtle pt-4">
            <Link
              to="/dashboard"
              className="rounded-md border border-border-subtle px-4 py-2 text-sm font-medium text-ink-secondary hover:bg-hoverbg"
            >
              Cancel
            </Link>
            <Button type="submit" isLoading={saving}>
              Save Report Changes
            </Button>
          </div>
        </form>
      </GlassCard>

      {report.editHistory && report.editHistory.length > 0 && (
        <GlassCard className="space-y-3">
          <div className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-ink-secondary">
            <Clock className="h-4 w-4 text-accent-cyan" aria-hidden="true" />
            <span>Edit Audit History ({report.editHistory.length})</span>
          </div>
          <ul className="space-y-2">
            {[...report.editHistory].reverse().map((entry, idx) => (
              <li
                key={`${entry.editedAt}-${idx}`}
                className="flex flex-wrap items-center justify-between gap-2 rounded-md border border-border-subtle bg-subtle px-3 py-2 text-xs"
              >
                <span className="font-medium text-ink-primary">{entry.summary}</span>
                <span className="text-ink-muted">
                  {new Date(entry.editedAt).toLocaleString()}
                </span>
              </li>
            ))}
          </ul>
        </GlassCard>
      )}
    </div>
  );
}
