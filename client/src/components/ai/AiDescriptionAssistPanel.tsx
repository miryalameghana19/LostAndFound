import { useEffect, useState } from 'react';
import { ChevronDown, ChevronUp, RotateCcw, Sparkles, Wand2 } from 'lucide-react';
import { Button } from '@/components/ui/Button';
import { inputBaseClasses } from '@/components/ui/FormField';
import { aiService } from '@/services/aiService';
import { ApiError } from '@/services/apiClient';
import type { DescriptionAssistResult, ItemCategory, RecallQuestionItem } from '@/types/domain';

interface AiDescriptionAssistPanelProps {
  reportType: 'lost' | 'found';
  category: ItemCategory;
  itemName: string;
  description: string;
  location?: string;
  date?: string;
  isAuthenticated: boolean;
  onApplyDescription: (nextDescription: string) => void;
  onAddTraits: (traits: string[]) => void;
}

export function AiDescriptionAssistPanel({
  reportType,
  category,
  itemName,
  description,
  location,
  date,
  isAuthenticated,
  onApplyDescription,
  onAddTraits
}: AiDescriptionAssistPanelProps) {
  const [expanded, setExpanded] = useState(false);
  const [questions, setQuestions] = useState<RecallQuestionItem[]>([]);
  const [answers, setAnswers] = useState<Record<string, string>>({});
  const [loadingAssist, setLoadingAssist] = useState(false);
  const [assistError, setAssistError] = useState<string | null>(null);
  const [assistResult, setAssistResult] = useState<DescriptionAssistResult | null>(null);
  const [appliedOriginal, setAppliedOriginal] = useState<string | null>(null);

  useEffect(() => {
    let active = true;
    setAnswers({});
    setAssistResult(null);
    setAssistError(null);

    if (!isAuthenticated) {
      setQuestions([]);
      return;
    }

    aiService
      .getRecallQuestions(category)
      .then((qs) => {
        if (active) setQuestions(qs);
      })
      .catch(() => {
        if (active) setQuestions([]);
      });

    return () => {
      active = false;
    };
  }, [category, isAuthenticated]);

  const handleGenerateAssist = async () => {
    setAssistError(null);
    if (!isAuthenticated) {
      setAssistError('Sign in to use Gemini AI description assistance.');
      return;
    }

    setLoadingAssist(true);
    try {
      const recallAnswers = questions
        .map((q) => ({
          question: q.question,
          answer: (answers[q.id] ?? '').trim()
        }))
        .filter((entry) => entry.answer.length > 0);

      const result = await aiService.assistDescription({
        reportType,
        itemName: itemName.trim() || undefined,
        category,
        originalDescription: description,
        recallAnswers,
        location: location?.trim() || undefined,
        date: date || undefined
      });
      setAssistResult(result);
    } catch (err) {
      if (err instanceof ApiError) {
        setAssistError(err.message);
      } else {
        setAssistError('AI description assistant is currently unavailable.');
      }
    } finally {
      setLoadingAssist(false);
    }
  };

  const handleApplySuggestion = () => {
    if (!assistResult) return;
    setAppliedOriginal(description);
    onApplyDescription(assistResult.polishedDescription);
    if (assistResult.suggestedCharacteristics.length > 0) {
      onAddTraits(assistResult.suggestedCharacteristics);
    }
  };

  const handleRevertOriginal = () => {
    if (appliedOriginal === null) return;
    onApplyDescription(appliedOriginal);
    setAppliedOriginal(null);
  };

  return (
    <div className="rounded-lg border border-border-strong bg-subtle p-4 space-y-3">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-accent-primary">
          <Sparkles className="h-4 w-4" aria-hidden="true" />
          <span>AI Description &amp; Recall Assistant (Optional)</span>
        </div>
        <button
          type="button"
          onClick={() => setExpanded((prev) => !prev)}
          className="inline-flex items-center gap-1 rounded-md border border-border-subtle bg-surface px-2.5 py-1 text-xs font-medium text-ink-secondary hover:bg-hoverbg hover:text-ink-primary"
        >
          <span>{expanded ? 'Hide Assistant' : 'Guided Recall & Polish'}</span>
          {expanded ? (
            <ChevronUp className="h-3.5 w-3.5" aria-hidden="true" />
          ) : (
            <ChevronDown className="h-3.5 w-3.5" aria-hidden="true" />
          )}
        </button>
      </div>

      {!expanded ? (
        <p className="text-xs text-ink-secondary">
          Optional: open category-aware questions for <strong>{category}</strong> or polish your
          draft into a clearer searchable description without losing your original wording.
        </p>
      ) : (
        <div className="space-y-4 pt-1">
          {questions.length > 0 ? (
            <div className="space-y-2.5">
              <p className="text-xs text-ink-secondary">
                Skip any question you do not remember. AI uses only details you enter—it never
                invents facts.
              </p>
              {questions.map((q) => (
                <div key={q.id} className="space-y-1">
                  <label
                    htmlFor={`recall-${reportType}-${q.id}`}
                    className="block text-xs font-medium text-ink-primary"
                  >
                    {q.question}
                  </label>
                  <input
                    id={`recall-${reportType}-${q.id}`}
                    type="text"
                    value={answers[q.id] ?? ''}
                    onChange={(e) =>
                      setAnswers((prev) => ({ ...prev, [q.id]: e.target.value }))
                    }
                    placeholder={q.placeholder}
                    className={inputBaseClasses}
                  />
                </div>
              ))}
            </div>
          ) : (
            <p className="text-xs text-ink-muted">
              {isAuthenticated
                ? 'Write a quick draft description above and click below to structure it with AI.'
                : 'Sign in to load category recall prompts and Gemini AI polishing.'}
            </p>
          )}

          <div className="flex flex-wrap items-center gap-2">
            <Button
              type="button"
              size="sm"
              variant="secondary"
              isLoading={loadingAssist}
              onClick={handleGenerateAssist}
              leftIcon={<Wand2 className="h-3.5 w-3.5" aria-hidden="true" />}
            >
              Polish Description with AI
            </Button>

            {appliedOriginal !== null && (
              <Button
                type="button"
                size="sm"
                variant="ghost"
                onClick={handleRevertOriginal}
                leftIcon={<RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />}
              >
                Revert to Original
              </Button>
            )}
          </div>

          {assistError && (
            <div
              role="alert"
              className="rounded-md border border-status-warning/40 bg-status-warning/10 px-3 py-2 text-xs text-alert-warning"
            >
              {assistError}
            </div>
          )}

          {assistResult && (
            <div className="rounded-md border border-status-info/40 bg-surface p-3.5 space-y-2.5">
              <p className="text-xs font-semibold text-alert-info">
                Suggested Searchable Description
              </p>
              <p className="text-sm leading-relaxed text-ink-primary">
                {assistResult.polishedDescription}
              </p>

              {assistResult.suggestedCharacteristics.length > 0 && (
                <div className="flex flex-wrap gap-1.5">
                  {assistResult.suggestedCharacteristics.map((trait) => (
                    <span
                      key={trait}
                      className="rounded-full border border-border-subtle bg-subtle px-2.5 py-0.5 text-[11px] text-ink-secondary"
                    >
                      {trait}
                    </span>
                  ))}
                </div>
              )}

              {assistResult.notes && (
                <p className="text-xs text-ink-muted">{assistResult.notes}</p>
              )}

              <div className="flex flex-wrap gap-2 pt-1">
                <Button type="button" size="sm" onClick={handleApplySuggestion}>
                  Use Suggested Description
                </Button>
                <Button
                  type="button"
                  size="sm"
                  variant="ghost"
                  onClick={() => setAssistResult(null)}
                >
                  Keep Original
                </Button>
              </div>
            </div>
          )}
        </div>
      )}
    </div>
  );
}
