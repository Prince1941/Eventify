import { Loader2, Plus, Save, Sparkles, X } from 'lucide-react';
import { useState } from 'react';
import {
  ACADEMIC_YEAR_OPTIONS,
  DEPARTMENT_OPTIONS,
} from '../data/initialData';

const PRESET_INTERESTS = [
  'Web Development',
  'AI & Machine Learning',
  'Cloud Computing',
  'Cybersecurity',
  'Mobile Apps',
  'Robotics & IoT',
  'Cultural & Music',
  'Sports & Athletics',
  'Entrepreneurship',
  'UI/UX Design',
  'Data Science',
  'Technical Quiz',
];

export default function StudentInterestsModal({
  isOpen,
  user,
  onClose,
  onSave,
}) {
  const [interests, setInterests] = useState(() =>
    Array.isArray(user?.interests) ? user.interests : []
  );
  const [customInterest, setCustomInterest] = useState('');
  const [skillsText, setSkillsText] = useState(() =>
    Array.isArray(user?.skills) ? user.skills.join(', ') : ''
  );
  const [department, setDepartment] = useState(
    () => user?.department || DEPARTMENT_OPTIONS[0]
  );
  const [year, setYear] = useState(
    () => user?.year || ACADEMIC_YEAR_OPTIONS[0]
  );
  const [saving, setSaving] = useState(false);

  if (!isOpen) return null;

  function togglePreset(tag) {
    setInterests((prev) => {
      const exists = prev.some((t) => t.toLowerCase() === tag.toLowerCase());
      if (exists) {
        return prev.filter((t) => t.toLowerCase() !== tag.toLowerCase());
      }
      return [...prev, tag];
    });
  }

  function handleAddCustom() {
    const clean = customInterest.trim();
    if (!clean) return;
    if (!interests.some((t) => t.toLowerCase() === clean.toLowerCase())) {
      setInterests((prev) => [...prev, clean]);
    }
    setCustomInterest('');
  }

  async function handleSubmit(e) {
    e.preventDefault();
    if (saving) return;
    setSaving(true);
    try {
      const skills = skillsText
        .split(',')
        .map((s) => s.trim())
        .filter(Boolean);
      await onSave({
        interests,
        skills,
        department,
        year,
      });
    } finally {
      setSaving(false);
    }
  }

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/55 p-4 backdrop-blur-xs"
      role="dialog"
      aria-modal="true"
      aria-labelledby="interests-modal-title"
    >
      <form
        onSubmit={handleSubmit}
        className="animate-modal-enter flex max-h-[90vh] w-full max-w-xl flex-col overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-2xl"
      >
        <div className="flex items-center justify-between border-b border-slate-100 bg-slate-50 px-6 py-4">
          <div className="flex items-center gap-2.5">
            <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-indigo-600 text-white">
              <Sparkles className="h-4 w-4" />
            </div>
            <div>
              <h2
                id="interests-modal-title"
                className="text-base font-bold text-slate-900"
              >
                Personalize Event Recommendations
              </h2>
              <p className="text-xs text-slate-500">
                Select interests &amp; skills to refine your &ldquo;Recommended for You&rdquo; feed.
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-200/70 hover:text-slate-700"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="flex-1 space-y-5 overflow-y-auto p-6">
          <div>
            <label className="mb-2 block text-xs font-semibold text-slate-700">
              Select Campus Interests
            </label>
            <div className="flex flex-wrap gap-2">
              {PRESET_INTERESTS.map((tag) => {
                const selected = interests.some(
                  (t) => t.toLowerCase() === tag.toLowerCase()
                );
                return (
                  <button
                    key={tag}
                    type="button"
                    onClick={() => togglePreset(tag)}
                    className={`rounded-full px-3 py-1.5 text-xs font-semibold transition ${
                      selected
                        ? 'bg-indigo-600 text-white shadow-2xs'
                        : 'border border-slate-200 bg-white text-slate-600 hover:bg-slate-50'
                    }`}
                  >
                    {tag}
                  </button>
                );
              })}
            </div>

            <div className="mt-3 flex gap-2">
              <input
                type="text"
                value={customInterest}
                onChange={(e) => setCustomInterest(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter') {
                    e.preventDefault();
                    handleAddCustom();
                  }
                }}
                placeholder="Add custom interest (e.g. Blockchain, Debate)..."
                className="flex-1 rounded-xl border border-slate-300 px-3 py-2 text-xs outline-none focus:border-indigo-500"
              />
              <button
                type="button"
                onClick={handleAddCustom}
                className="inline-flex items-center gap-1 rounded-xl border border-indigo-200 bg-indigo-50 px-3 py-2 text-xs font-semibold text-indigo-700 hover:bg-indigo-100"
              >
                <Plus className="h-3.5 w-3.5" />
                Add
              </button>
            </div>

            {interests.length > 0 && (
              <div className="mt-2.5 flex flex-wrap gap-1.5">
                {interests.map((tag) => (
                  <span
                    key={tag}
                    className="inline-flex items-center gap-1 rounded-md bg-indigo-50 px-2 py-0.5 text-[11px] font-semibold text-indigo-700"
                  >
                    {tag}
                    <button
                      type="button"
                      onClick={() => togglePreset(tag)}
                      aria-label={`Remove ${tag}`}
                      className="text-indigo-500 hover:text-indigo-900"
                    >
                      <X className="h-3 w-3" />
                    </button>
                  </span>
                ))}
              </div>
            )}
          </div>

          <div>
            <label className="mb-1 block text-xs font-semibold text-slate-700">
              Skills (comma-separated)
            </label>
            <input
              type="text"
              value={skillsText}
              onChange={(e) => setSkillsText(e.target.value)}
              placeholder="React, Python, Figma, Public Speaking"
              className="w-full rounded-xl border border-slate-300 px-3.5 py-2 text-sm outline-none focus:border-indigo-500"
            />
          </div>

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <div>
              <label className="mb-1 block text-xs font-semibold text-slate-700">
                Department
              </label>
              <select
                value={department}
                onChange={(e) => setDepartment(e.target.value)}
                className="w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-xs outline-none focus:border-indigo-500"
              >
                {DEPARTMENT_OPTIONS.map((opt) => (
                  <option key={opt} value={opt}>
                    {opt}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="mb-1 block text-xs font-semibold text-slate-700">
                Academic Year
              </label>
              <select
                value={year}
                onChange={(e) => setYear(e.target.value)}
                className="w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-xs outline-none focus:border-indigo-500"
              >
                {ACADEMIC_YEAR_OPTIONS.map((opt) => (
                  <option key={opt} value={opt}>
                    {opt}
                  </option>
                ))}
              </select>
            </div>
          </div>
        </div>

        <div className="flex items-center justify-end gap-2.5 border-t border-slate-100 bg-slate-50 px-6 py-4">
          <button
            type="button"
            onClick={onClose}
            className="rounded-xl border border-slate-300 bg-white px-4 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-100"
          >
            Cancel
          </button>
          <button
            type="submit"
            disabled={saving}
            className="inline-flex items-center gap-1.5 rounded-xl bg-indigo-600 px-4 py-2 text-xs font-semibold text-white hover:bg-indigo-700 disabled:opacity-60"
          >
            {saving ? (
              <Loader2 className="h-3.5 w-3.5 animate-spin" />
            ) : (
              <Save className="h-3.5 w-3.5" />
            )}
            Save &amp; Update Recommendations
          </button>
        </div>
      </form>
    </div>
  );
}
