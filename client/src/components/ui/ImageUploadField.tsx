import { useEffect, useId, useState, type ChangeEvent } from 'react';
import { ImagePlus, Trash2, Upload } from 'lucide-react';
import { Button } from './Button';

const ALLOWED_TYPES = new Set(['image/jpeg', 'image/png', 'image/webp', 'image/gif']);
const MAX_FILE_BYTES = 5 * 1024 * 1024;

interface ImageUploadFieldProps {
  file: File | null;
  onChange: (file: File | null) => void;
  label?: string;
  helperText?: string;
}

export function ImageUploadField({
  file,
  onChange,
  label = 'Item Photograph (Optional)',
  helperText = 'No photo? No problem — text-only reports are fully supported. Accepted: JPG, PNG, WEBP, GIF up to 5 MB.'
}: ImageUploadFieldProps) {
  const inputId = useId();
  const [previewUrl, setPreviewUrl] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!file) {
      setPreviewUrl(null);
      return;
    }
    const objectUrl = URL.createObjectURL(file);
    setPreviewUrl(objectUrl);
    return () => {
      URL.revokeObjectURL(objectUrl);
    };
  }, [file]);

  const handleFileChange = (e: ChangeEvent<HTMLInputElement>) => {
    const selected = e.target.files?.[0] ?? null;
    setError(null);

    if (!selected) {
      onChange(null);
      return;
    }

    if (!ALLOWED_TYPES.has(selected.type)) {
      setError('Unsupported file format. Please upload a JPG, PNG, WEBP, or GIF image.');
      e.target.value = '';
      return;
    }

    if (selected.size > MAX_FILE_BYTES) {
      setError('Image exceeds the 5 MB maximum size limit.');
      e.target.value = '';
      return;
    }

    onChange(selected);
  };

  const handleRemove = () => {
    setError(null);
    onChange(null);
  };

  return (
    <div className="space-y-2">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <label htmlFor={inputId} className="text-sm font-medium text-ink-primary">
          {label}
        </label>
        <span className="rounded-full border border-status-info/35 bg-status-info/10 px-2.5 py-0.5 text-[11px] font-medium text-alert-info">
          Photo Optional
        </span>
      </div>

      {!file ? (
        <label
          htmlFor={inputId}
          className="flex cursor-pointer flex-col items-center justify-center gap-2 rounded-lg border border-dashed border-border-strong bg-subtle px-4 py-6 text-center transition hover:border-accent-primary hover:bg-hoverbg"
        >
          <div className="flex h-10 w-10 items-center justify-center rounded-full bg-accent-primary/15 text-accent-primary">
            <ImagePlus className="h-5 w-5" aria-hidden="true" />
          </div>
          <div className="text-sm font-medium text-ink-primary">
            Click to upload an image
          </div>
          <div className="flex items-center gap-1.5 text-xs text-ink-muted">
            <Upload className="h-3.5 w-3.5" aria-hidden="true" />
            <span>JPG, PNG, WEBP, or GIF (max 5 MB)</span>
          </div>
        </label>
      ) : (
        <div className="glass-panel flex flex-col gap-4 rounded-lg p-4 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex items-center gap-4">
            {previewUrl && (
              <img
                src={previewUrl}
                alt={`Preview of ${file.name}`}
                loading="lazy"
                className="h-20 w-20 rounded-md border border-border-subtle object-cover"
              />
            )}
            <div className="min-w-0">
              <p className="truncate text-sm font-medium text-ink-primary">{file.name}</p>
              <p className="text-xs text-ink-muted">
                {(file.size / 1024).toFixed(1)} KB • {file.type}
              </p>
            </div>
          </div>
          <Button
            variant="danger"
            size="sm"
            onClick={handleRemove}
            leftIcon={<Trash2 className="h-3.5 w-3.5" aria-hidden="true" />}
            aria-label="Remove selected image"
          >
            Remove Image
          </Button>
        </div>
      )}

      <input
        id={inputId}
        type="file"
        accept="image/jpeg,image/png,image/webp,image/gif"
        onChange={handleFileChange}
        className="sr-only"
      />

      {error ? (
        <p role="alert" className="text-xs font-medium text-alert-danger">
          {error}
        </p>
      ) : (
        <p className="text-xs text-ink-muted">{helperText}</p>
      )}
    </div>
  );
}
