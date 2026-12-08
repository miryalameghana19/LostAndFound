import { useState, type FormEvent } from 'react';
import { Link } from 'react-router-dom';
import { CheckCircle2, Plus, X } from 'lucide-react';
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

export function ReportFoundPage() {
  const { isAuthenticated } = useAuth();

  const [itemName, setItemName] = useState('');
  const [category, setCategory] = useState<ItemCategory>('Electronics');
  const [description, setDescription] = useState('');
  const [dateFound, setDateFound] = useState('');
  const [approximateTime, setApproximateTime] = useState('');
  const [location, setLocation] = useState('');
  const [coordinates, setCoordinates] = useState<{ lat: number; lng: number } | undefined>(
    undefined
  );
  const [imageFile, setImageFile] = useState<File | null>(null);
  const [featureInput, setFeatureInput] = useState('');
  const [features, setFeatures] = useState<string[]>([]);
  const [additionalInfo, setAdditionalInfo] = useState('');

  const [isReviewing, setIsReviewing] = useState(false);
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [submitError, setSubmitError] = useState<string | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [submittedReport, setSubmittedReport] = useState<ItemReport | null>(null);

  const validate = () => {
    const nextErrors: Record<string, string> = {};
    if (itemName.trim().length < 2) nextErrors.itemName = 'Item name must be at least 2 characters.';
    if (description.trim().length < 10) {
      nextErrors.description = 'Description must be at least 10 characters.';
    }
    if (!dateFound) nextErrors.dateFound = 'Date found is required.';
    if (location.trim().length < 2) nextErrors.location = 'Location found is required.';

    setErrors(nextErrors);
    return Object.keys(nextErrors).length === 0;
  };

  const addFeature = () => {
    const trimmed = featureInput.trim();
    if (!trimmed || features.includes(trimmed)) return;
    setFeatures((prev) => [...prev, trimmed]);
    setFeatureInput('');
  };

  const handleReview = (e: FormEvent) => {
    e.preventDefault();
    setSubmitError(null);
    if (validate()) {
      setIsReviewing(true);
    }
  };

  const handleConfirmSubmit = async () => {
    setSubmitError(null);
    if (!isAuthenticated) {
      setSubmitError(
        'Please sign in before submitting so your found-item report can be saved to MongoDB.'
      );
      return;
    }

    setIsSubmitting(true);
    try {
      const created = await reportService.createFoundItem({
        itemName: itemName.trim(),
        category,
        description: description.trim(),
        date: dateFound,
        approximateTime: approximateTime.trim() || undefined,
        location: location.trim(),
        coordinates,
        distinctiveCharacteristics: features,
        additionalInfo: additionalInfo.trim() || undefined,
        imageFile
      });
      setSubmittedReport(created);
    } catch (err) {
      if (err instanceof ApiError) {
        setSubmitError(err.message);
      } else {
        setSubmitError('Failed to submit found-item report.');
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
            Found Item Report Saved
          </h1>
          <p className="text-sm text-ink-secondary">
            Thank you for reporting <strong className="text-ink-primary">{submittedReport.itemName}</strong>.
            The report is saved{' '}
            {submittedReport.imageUrl ? 'with its uploaded photo.' : 'without a photograph.'}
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
        <h1 className="font-display text-3xl font-bold text-ink-primary">Report Found Item</h1>
        <p className="text-sm text-ink-secondary">
          Log an item you found so its rightful owner can locate and verify ownership safely.
        </p>
      </div>

      {!isAuthenticated && (
        <DemoNoticeBanner
          title="Authentication Required to Save"
          message="Sign in to persist found-item reports to MongoDB. You may still fill and validate the form below."
        />
      )}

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

        {!isReviewing ? (
          <form onSubmit={handleReview} noValidate className="space-y-5">
            <div className="grid gap-4 sm:grid-cols-2">
              <FormField id="found-item-name" label="Item Name" required error={errors.itemName}>
                <input
                  id="found-item-name"
                  type="text"
                  value={itemName}
                  onChange={(e) => setItemName(e.target.value)}
                  aria-invalid={Boolean(errors.itemName)}
                  placeholder="e.g., Black Leather Wallet"
                  className={inputBaseClasses}
                />
              </FormField>

              <FormField id="found-category" label="Category" required>
                <select
                  id="found-category"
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

            <FormField
              id="found-description"
              label="Description"
              required
              error={errors.description}
            >
              <textarea
                id="found-description"
                rows={4}
                value={description}
                onChange={(e) => setDescription(e.target.value)}
                aria-invalid={Boolean(errors.description)}
                placeholder="Describe condition, appearance, and where you turned it in..."
                className={inputBaseClasses}
              />
            </FormField>

            <AiDescriptionAssistPanel
              reportType="found"
              category={category}
              itemName={itemName}
              description={description}
              location={location}
              date={dateFound}
              isAuthenticated={isAuthenticated}
              onApplyDescription={setDescription}
              onAddTraits={(traits) =>
                setFeatures((prev) => Array.from(new Set([...prev, ...traits])))
              }
            />

            <div className="grid gap-4 sm:grid-cols-2">
              <FormField id="found-date" label="Date Found" required error={errors.dateFound}>
                <input
                  id="found-date"
                  type="date"
                  value={dateFound}
                  onChange={(e) => setDateFound(e.target.value)}
                  aria-invalid={Boolean(errors.dateFound)}
                  className={inputBaseClasses}
                />
              </FormField>

              <FormField id="found-time" label="Approximate Time Found">
                <input
                  id="found-time"
                  type="text"
                  value={approximateTime}
                  onChange={(e) => setApproximateTime(e.target.value)}
                  placeholder="e.g., 4:00 PM"
                  className={inputBaseClasses}
                />
              </FormField>
            </div>

            <LocationPicker
              id="found-location"
              label="Location Found"
              value={location}
              coordinates={coordinates}
              error={errors.location}
              helperText="Where you found the item. Optionally pin it on the map."
              onChangeLocation={setLocation}
              onChangeCoordinates={setCoordinates}
            />

            <ImageUploadField
              file={imageFile}
              onChange={setImageFile}
              label="Found Item Photograph (Optional)"
              helperText="Optional: upload a clear photo if safe to share (avoid exposing sensitive ID numbers). JPG, PNG, WEBP, GIF up to 5 MB."
            />

            <div className="space-y-2">
              <label htmlFor="found-feature-input" className="block text-sm font-medium text-ink-primary">
                Distinctive Features
              </label>
              <div className="flex gap-2">
                <input
                  id="found-feature-input"
                  type="text"
                  value={featureInput}
                  onChange={(e) => setFeatureInput(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter') {
                      e.preventDefault();
                      addFeature();
                    }
                  }}
                  placeholder="e.g., Silver zipper pull, small scratch on top"
                  className={inputBaseClasses}
                />
                <Button
                  variant="secondary"
                  onClick={addFeature}
                  leftIcon={<Plus className="h-4 w-4" aria-hidden="true" />}
                >
                  Add
                </Button>
              </div>
              {features.length > 0 && (
                <ul className="flex flex-wrap gap-2 pt-1">
                  {features.map((feat) => (
                    <li
                      key={feat}
                      className="inline-flex items-center gap-1.5 rounded-full border border-border-strong bg-accent-primary/10 px-3 py-1 text-xs font-medium text-accent-primary"
                    >
                      <span>{feat}</span>
                      <button
                        type="button"
                        onClick={() => setFeatures((prev) => prev.filter((item) => item !== feat))}
                        aria-label={`Remove feature ${feat}`}
                      >
                        <X className="h-3 w-3" aria-hidden="true" />
                      </button>
                    </li>
                  ))}
                </ul>
              )}
            </div>

            <FormField id="found-additional" label="Additional Information">
              <textarea
                id="found-additional"
                rows={3}
                value={additionalInfo}
                onChange={(e) => setAdditionalInfo(e.target.value)}
                placeholder="Where the item is currently held (e.g., Security Desk)..."
                className={inputBaseClasses}
              />
            </FormField>

            <div className="flex justify-end pt-2">
              <Button type="submit">Review Submission</Button>
            </div>
          </form>
        ) : (
          <div className="space-y-6">
            <h2 className="font-display text-lg font-semibold text-ink-primary">
              Review Found Item Report
            </h2>
            <dl className="grid gap-4 rounded-lg border border-border-subtle bg-subtle p-4 sm:grid-cols-2">
              <div>
                <dt className="text-xs text-ink-muted">Item Name</dt>
                <dd className="text-sm font-medium text-ink-primary">{itemName}</dd>
              </div>
              <div>
                <dt className="text-xs text-ink-muted">Category</dt>
                <dd className="text-sm text-ink-primary">{category}</dd>
              </div>
              <div>
                <dt className="text-xs text-ink-muted">Date Found</dt>
                <dd className="text-sm text-ink-primary">{dateFound}</dd>
              </div>
              <div>
                <dt className="text-xs text-ink-muted">Location Found</dt>
                <dd className="text-sm text-ink-primary">{location}</dd>
              </div>
              <div className="sm:col-span-2">
                <dt className="text-xs text-ink-muted">Description</dt>
                <dd className="mt-1 text-sm text-ink-secondary">{description}</dd>
              </div>
              <div>
                <dt className="text-xs text-ink-muted">Photograph</dt>
                <dd className="mt-1 text-sm text-ink-primary">
                  {imageFile ? imageFile.name : 'None attached (optional)'}
                </dd>
              </div>
              <div>
                <dt className="text-xs text-ink-muted">Distinctive Features</dt>
                <dd className="mt-1 text-sm text-ink-secondary">
                  {features.length > 0 ? features.join(', ') : 'None listed'}
                </dd>
              </div>
            </dl>

            <div className="flex items-center justify-between">
              <Button variant="secondary" onClick={() => setIsReviewing(false)}>
                Edit Details
              </Button>
              <Button
                onClick={() => void handleConfirmSubmit()}
                isLoading={isSubmitting}
                leftIcon={<CheckCircle2 className="h-4 w-4" aria-hidden="true" />}
              >
                Submit Found Report
              </Button>
            </div>
          </div>
        )}
      </GlassCard>
    </div>
  );
}
