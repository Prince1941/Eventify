import {
  AlertCircle,
  Building2,
  Check,
  CheckCircle2,
  ChevronDown,
  Loader2,
  MapPin,
  PlusCircle,
  Search,
  Sparkles,
} from 'lucide-react';
import { useEffect, useId, useMemo, useRef, useState } from 'react';
import {
  checkSimilarColleges,
  getCitiesByState,
  getIndianStates,
  searchApprovedColleges,
} from '../services/collegeService';

function SearchableOptionSelect({
  id,
  label,
  placeholder,
  options = [],
  value = '',
  disabled = false,
  loading = false,
  emptyText = 'No options found',
  onSelect,
}) {
  const [open, setOpen] = useState(false);
  const [filterText, setFilterText] = useState(value);
  const [activeIndex, setActiveIndex] = useState(0);
  const containerRef = useRef(null);
  const listboxId = `${id}-listbox`;

  useEffect(() => {
    setFilterText(value);
  }, [value]);

  useEffect(() => {
    function handleOutside(e) {
      if (containerRef.current && !containerRef.current.contains(e.target)) {
        setOpen(false);
        setFilterText(value);
      }
    }
    document.addEventListener('mousedown', handleOutside);
    document.addEventListener('touchstart', handleOutside);
    return () => {
      document.removeEventListener('mousedown', handleOutside);
      document.removeEventListener('touchstart', handleOutside);
    };
  }, [value]);

  const filtered = useMemo(() => {
    const q = String(filterText || '')
      .trim()
      .toLowerCase();
    if (!q || (value && q === value.toLowerCase())) {
      return options;
    }
    return options.filter((opt) => opt.name.toLowerCase().includes(q));
  }, [options, filterText, value]);

  function chooseOption(option) {
    setOpen(false);
    setFilterText(option.name);
    onSelect(option.name);
  }

  function handleKeyDown(e) {
    if (disabled) return;
    if (!open && (e.key === 'ArrowDown' || e.key === 'Enter')) {
      setOpen(true);
      setActiveIndex(0);
      e.preventDefault();
      return;
    }
    if (!open) return;

    if (e.key === 'ArrowDown') {
      e.preventDefault();
      setActiveIndex((prev) =>
        filtered.length === 0 ? 0 : (prev + 1) % filtered.length
      );
    } else if (e.key === 'ArrowUp') {
      e.preventDefault();
      setActiveIndex((prev) =>
        filtered.length === 0
          ? 0
          : (prev - 1 + filtered.length) % filtered.length
      );
    } else if (e.key === 'Enter') {
      e.preventDefault();
      if (filtered[activeIndex]) {
        chooseOption(filtered[activeIndex]);
      }
    } else if (e.key === 'Escape') {
      setOpen(false);
      setFilterText(value);
    }
  }

  return (
    <div className="relative" ref={containerRef}>
      <label
        htmlFor={id}
        className="mb-1 block text-xs font-medium text-slate-700"
      >
        {label} <span className="text-red-500">*</span>
      </label>
      <div className="relative">
        <MapPin className="pointer-events-none absolute top-1/2 left-2.5 h-3.5 w-3.5 -translate-y-1/2 text-slate-400" />
        <input
          id={id}
          type="text"
          role="combobox"
          aria-expanded={open}
          aria-controls={listboxId}
          aria-autocomplete="list"
          disabled={disabled}
          value={filterText}
          onFocus={() => {
            if (!disabled) {
              setOpen(true);
              setActiveIndex(0);
            }
          }}
          onChange={(e) => {
            setFilterText(e.target.value);
            setOpen(true);
            setActiveIndex(0);
          }}
          onKeyDown={handleKeyDown}
          placeholder={loading ? 'Loading...' : placeholder}
          className="w-full rounded-lg border border-slate-300 bg-white py-2 pr-8 pl-8 text-xs text-slate-900 outline-none transition focus:border-indigo-500 focus:ring-2 focus:ring-indigo-100 disabled:cursor-not-allowed disabled:bg-slate-100 disabled:text-slate-400"
        />
        <button
          type="button"
          tabIndex={-1}
          disabled={disabled}
          aria-label={`Toggle ${label}`}
          onClick={() => !disabled && setOpen((prev) => !prev)}
          className="absolute top-1/2 right-2 -translate-y-1/2 text-slate-400 hover:text-slate-600 disabled:opacity-50"
        >
          {loading ? (
            <Loader2 className="h-3.5 w-3.5 animate-spin" />
          ) : (
            <ChevronDown className="h-3.5 w-3.5" />
          )}
        </button>
      </div>

      {open && !disabled && (
        <ul
          id={listboxId}
          role="listbox"
          className="absolute z-40 mt-1 max-h-52 w-full overflow-y-auto rounded-xl border border-slate-200 bg-white py-1 shadow-lg"
        >
          {filtered.length === 0 ? (
            <li className="px-3 py-2 text-xs text-slate-500">{emptyText}</li>
          ) : (
            filtered.map((opt, idx) => {
              const isSelected = opt.name === value;
              const isActive = idx === activeIndex;
              return (
                <li
                  key={opt.name}
                  role="option"
                  aria-selected={isSelected}
                  onMouseDown={(e) => {
                    e.preventDefault();
                    chooseOption(opt);
                  }}
                  onClick={() => chooseOption(opt)}
                  className={`flex cursor-pointer items-center justify-between gap-2 px-3 py-2 text-xs transition ${
                    isActive
                      ? 'bg-indigo-50 text-indigo-800'
                      : 'text-slate-700 hover:bg-slate-50'
                  }`}
                >
                  <span className="truncate font-medium">{opt.name}</span>
                  <div className="flex shrink-0 items-center gap-1.5">
                    {opt.subtitle && (
                      <span className="text-[10px] text-slate-400">
                        {opt.subtitle}
                      </span>
                    )}
                    {isSelected && (
                      <Check className="h-3.5 w-3.5 text-indigo-600" />
                    )}
                  </div>
                </li>
              );
            })
          )}
        </ul>
      )}
    </div>
  );
}

/**
 * Sequential Smart Indian College Selector:
 * 1. Searchable State / Union Territory
 * 2. Searchable City / District
 * 3. Debounced Autocomplete College search + "My college is not listed – Add manually"
 */
export default function SmartCollegeSelector({ value = {}, onChange }) {
  const uid = useId();
  const [states, setStates] = useState([]);
  const [statesLoading, setStatesLoading] = useState(true);
  const [statesError, setStatesError] = useState('');
  const [cities, setCities] = useState([]);
  const [citiesLoading, setCitiesLoading] = useState(false);
  const [citiesError, setCitiesError] = useState('');

  const [collegeQuery, setCollegeQuery] = useState(value.collegeName || '');
  const [suggestions, setSuggestions] = useState([]);
  const [searchingColleges, setSearchingColleges] = useState(false);
  const [collegesError, setCollegesError] = useState('');
  const [dropdownOpen, setDropdownOpen] = useState(false);
  const [activeIdx, setActiveIdx] = useState(0);
  const [hasSearched, setHasSearched] = useState(false);
  const [directoryRetryTick, setDirectoryRetryTick] = useState(0);

  const [customCollegeInput, setCustomCollegeInput] = useState(
    value.customCollegeName || ''
  );
  const [similarMatches, setSimilarMatches] = useState({
    approvedMatches: [],
    pendingMatches: [],
  });
  const [checkingSimilar, setCheckingSimilar] = useState(false);

  const collegeBoxRef = useRef(null);

  const selectedState = value.state || '';
  const selectedCity = value.city || '';
  const isManualMode = value.collegeSelectionType === 'custom_pending';

  useEffect(() => {
    let mounted = true;
    setStatesLoading(true);
    setStatesError('');
    getIndianStates()
      .then((rows) => {
        if (mounted) {
          setStates(
            rows.map((s) => ({
              name: s.name,
              subtitle: s.type === 'Union Territory' ? 'UT' : undefined,
            }))
          );
        }
      })
      .catch((err) => {
        if (mounted) {
          setStatesError(
            err?.message || 'Unable to load Indian states list. Please retry.'
          );
        }
      })
      .finally(() => {
        if (mounted) setStatesLoading(false);
      });
    return () => {
      mounted = false;
    };
  }, [directoryRetryTick]);

  useEffect(() => {
    if (!selectedState) {
      setCities([]);
      setCitiesError('');
      return undefined;
    }
    let mounted = true;
    setCitiesLoading(true);
    setCitiesError('');
    getCitiesByState(selectedState)
      .then((list) => {
        if (mounted) {
          setCities(list.map((name) => ({ name })));
        }
      })
      .catch((err) => {
        if (mounted) {
          setCities([]);
          setCitiesError(
            err?.message || `Unable to load cities for ${selectedState}.`
          );
        }
      })
      .finally(() => {
        if (mounted) setCitiesLoading(false);
      });
    return () => {
      mounted = false;
    };
  }, [selectedState, directoryRetryTick]);

  useEffect(() => {
    function handleOutside(e) {
      if (collegeBoxRef.current && !collegeBoxRef.current.contains(e.target)) {
        setDropdownOpen(false);
      }
    }
    document.addEventListener('mousedown', handleOutside);
    document.addEventListener('touchstart', handleOutside);
    return () => {
      document.removeEventListener('mousedown', handleOutside);
      document.removeEventListener('touchstart', handleOutside);
    };
  }, []);

  // Debounced college autocomplete lookup (>= 2 chars)
  useEffect(() => {
    if (
      isManualMode ||
      !selectedState ||
      !selectedCity ||
      collegeQuery.trim().length < 2
    ) {
      setSuggestions([]);
      setSearchingColleges(false);
      setHasSearched(false);
      return undefined;
    }

    // If query already matches the currently selected verified college, no re-search needed
    if (value.collegeId && collegeQuery === value.collegeName) {
      return undefined;
    }

    let cancelled = false;
    setSearchingColleges(true);
    setCollegesError('');
    const timer = setTimeout(() => {
      searchApprovedColleges({
        state: selectedState,
        city: selectedCity,
        q: collegeQuery.trim(),
        limit: 20,
      })
        .then((rows) => {
          if (!cancelled) {
            setSuggestions(rows);
            setHasSearched(true);
            setActiveIdx(0);
          }
        })
        .catch((err) => {
          if (!cancelled) {
            setSuggestions([]);
            setHasSearched(true);
            setCollegesError(
              err?.message || 'Unable to fetch matching colleges right now.'
            );
          }
        })
        .finally(() => {
          if (!cancelled) setSearchingColleges(false);
        });
    }, 280);

    return () => {
      cancelled = true;
      clearTimeout(timer);
    };
  }, [
    collegeQuery,
    selectedState,
    selectedCity,
    isManualMode,
    value.collegeId,
    value.collegeName,
    directoryRetryTick,
  ]);

  // Debounced duplicate check during manual custom entry
  useEffect(() => {
    if (
      !isManualMode ||
      !selectedState ||
      !selectedCity ||
      customCollegeInput.trim().length < 2
    ) {
      setSimilarMatches({ approvedMatches: [], pendingMatches: [] });
      return undefined;
    }

    let cancelled = false;
    setCheckingSimilar(true);
    const timer = setTimeout(() => {
      checkSimilarColleges({
        state: selectedState,
        city: selectedCity,
        name: customCollegeInput.trim(),
      })
        .then((res) => {
          if (!cancelled) setSimilarMatches(res);
        })
        .catch(() => {})
        .finally(() => {
          if (!cancelled) setCheckingSimilar(false);
        });
    }, 320);

    return () => {
      cancelled = true;
      clearTimeout(timer);
    };
  }, [isManualMode, selectedState, selectedCity, customCollegeInput]);

  function handleStateSelect(nextState) {
    setCollegeQuery('');
    setCustomCollegeInput('');
    setSuggestions([]);
    setDropdownOpen(false);
    setHasSearched(false);
    onChange({
      state: nextState,
      city: '',
      collegeSelectionType: '',
      collegeId: null,
      collegeSubmissionId: null,
      collegeName: '',
      customCollegeName: '',
    });
  }

  function handleCitySelect(nextCity) {
    setCollegeQuery('');
    setCustomCollegeInput('');
    setSuggestions([]);
    setDropdownOpen(false);
    setHasSearched(false);
    onChange({
      state: selectedState,
      city: nextCity,
      collegeSelectionType: '',
      collegeId: null,
      collegeSubmissionId: null,
      collegeName: '',
      customCollegeName: '',
    });
  }

  function handleSelectVerifiedCollege(college) {
    setCollegeQuery(college.name);
    setCustomCollegeInput('');
    setDropdownOpen(false);
    onChange({
      state: college.state || selectedState,
      city: college.city || selectedCity,
      collegeSelectionType: 'verified_directory',
      collegeId: college.id,
      collegeSubmissionId: null,
      collegeName: college.name,
      customCollegeName: '',
    });
  }

  function handleEnableManualMode() {
    const initialCustom = collegeQuery.trim();
    setDropdownOpen(false);
    setCustomCollegeInput(initialCustom);
    onChange({
      state: selectedState,
      city: selectedCity,
      collegeSelectionType: 'custom_pending',
      collegeId: null,
      collegeSubmissionId: null,
      collegeName: initialCustom,
      customCollegeName: initialCustom,
    });
  }

  function handleSelectPendingMatch(pendingItem) {
    setCustomCollegeInput(pendingItem.name);
    onChange({
      state: selectedState,
      city: selectedCity,
      collegeSelectionType: 'custom_pending',
      collegeId: null,
      collegeSubmissionId: pendingItem.id,
      collegeName: pendingItem.name,
      customCollegeName: pendingItem.name,
    });
  }

  function handleCollegeKeyDown(e) {
    if (!dropdownOpen) {
      if (e.key === 'ArrowDown' && suggestions.length > 0) {
        setDropdownOpen(true);
        e.preventDefault();
      }
      return;
    }

    const totalOptions = suggestions.length + 1; // +1 for manual entry option
    if (e.key === 'ArrowDown') {
      e.preventDefault();
      setActiveIdx((prev) => (prev + 1) % totalOptions);
    } else if (e.key === 'ArrowUp') {
      e.preventDefault();
      setActiveIdx((prev) => (prev - 1 + totalOptions) % totalOptions);
    } else if (e.key === 'Enter') {
      e.preventDefault();
      if (activeIdx < suggestions.length) {
        handleSelectVerifiedCollege(suggestions[activeIdx]);
      } else {
        handleEnableManualMode();
      }
    } else if (e.key === 'Escape') {
      setDropdownOpen(false);
    }
  }

  const hasSimilarSuggestions =
    similarMatches.approvedMatches.length > 0 ||
    similarMatches.pendingMatches.length > 0;

  return (
    <div className="space-y-3 rounded-xl border border-slate-200 bg-slate-50/60 p-3.5">
      <div className="flex items-center justify-between gap-2">
        <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-slate-800">
          <Building2 className="h-3.5 w-3.5 text-indigo-600" />
          College Selection (India Directory)
        </span>
        {value.collegeSelectionType === 'verified_directory' && value.collegeId && (
          <span className="inline-flex items-center gap-1 rounded-full bg-emerald-50 px-2 py-0.5 text-[10px] font-semibold text-emerald-700 ring-1 ring-emerald-200">
            <CheckCircle2 className="h-3 w-3" />
            Verified Directory
          </span>
        )}
        {isManualMode && (
          <span className="inline-flex items-center gap-1 rounded-full bg-amber-50 px-2 py-0.5 text-[10px] font-semibold text-amber-800 ring-1 ring-amber-200">
            Pending Verification
          </span>
        )}
      </div>

      {/* Step 1 & Step 2: State and City */}
      {(statesError || citiesError) && (
        <div className="flex items-center justify-between gap-2 rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-[11px] font-medium text-red-700">
          <span className="flex items-center gap-1.5">
            <AlertCircle className="h-3.5 w-3.5 shrink-0" />
            {statesError || citiesError}
          </span>
          <button
            type="button"
            onClick={() => setDirectoryRetryTick((c) => c + 1)}
            className="shrink-0 font-semibold underline hover:text-red-900"
          >
            Retry
          </button>
        </div>
      )}

      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
        <SearchableOptionSelect
          id={`${uid}-state`}
          label="State / Union Territory"
          placeholder="Search state or UT"
          options={states}
          value={selectedState}
          loading={statesLoading}
          emptyText="No matching State / UT"
          onSelect={handleStateSelect}
        />

        <SearchableOptionSelect
          id={`${uid}-city`}
          label="City / District"
          placeholder={
            selectedState ? 'Search city or district' : 'Select state first'
          }
          options={cities}
          value={selectedCity}
          disabled={!selectedState}
          loading={citiesLoading}
          emptyText="No cities listed in state"
          onSelect={handleCitySelect}
        />
      </div>

      {/* Step 3: Search College or Manual Entry */}
      {!isManualMode ? (
        <div className="relative" ref={collegeBoxRef}>
          <label
            htmlFor={`${uid}-college-search`}
            className="mb-1 block text-xs font-medium text-slate-700"
          >
            Search College <span className="text-red-500">*</span>
          </label>
          <div className="relative">
            <Search className="pointer-events-none absolute top-1/2 left-2.5 h-3.5 w-3.5 -translate-y-1/2 text-slate-400" />
            <input
              id={`${uid}-college-search`}
              type="text"
              role="combobox"
              aria-expanded={dropdownOpen}
              aria-controls={`${uid}-college-listbox`}
              aria-autocomplete="list"
              disabled={!selectedState || !selectedCity}
              value={collegeQuery}
              onFocus={() => {
                if (selectedState && selectedCity && collegeQuery.trim().length >= 2) {
                  setDropdownOpen(true);
                }
              }}
              onChange={(e) => {
                const next = e.target.value;
                setCollegeQuery(next);
                setDropdownOpen(next.trim().length >= 2);
                if (value.collegeId) {
                  onChange({
                    state: selectedState,
                    city: selectedCity,
                    collegeSelectionType: '',
                    collegeId: null,
                    collegeSubmissionId: null,
                    collegeName: '',
                    customCollegeName: '',
                  });
                }
              }}
              onKeyDown={handleCollegeKeyDown}
              placeholder={
                selectedState && selectedCity
                  ? `Type at least 2 characters to search in ${selectedCity}...`
                  : 'Select state and city first'
              }
              className="w-full rounded-lg border border-slate-300 bg-white py-2 pr-8 pl-8 text-xs text-slate-900 outline-none transition focus:border-indigo-500 focus:ring-2 focus:ring-indigo-100 disabled:cursor-not-allowed disabled:bg-slate-100 disabled:text-slate-400"
            />
            {searchingColleges && (
              <Loader2 className="absolute top-1/2 right-2.5 h-3.5 w-3.5 -translate-y-1/2 animate-spin text-indigo-600" />
            )}
          </div>

          {dropdownOpen && selectedState && selectedCity && (
            <ul
              id={`${uid}-college-listbox`}
              role="listbox"
              className="absolute z-40 mt-1 max-h-60 w-full overflow-y-auto rounded-xl border border-slate-200 bg-white py-1 shadow-lg"
            >
              {searchingColleges ? (
                <li className="flex items-center gap-2 px-3 py-2.5 text-xs text-slate-500">
                  <Loader2 className="h-3.5 w-3.5 animate-spin text-indigo-600" />
                  Searching colleges in {selectedCity}...
                </li>
              ) : collegesError ? (
                <li className="flex items-center justify-between gap-2 px-3 py-2.5 text-xs text-red-700">
                  <span className="flex items-center gap-1.5">
                    <AlertCircle className="h-3.5 w-3.5 shrink-0" />
                    {collegesError}
                  </span>
                  <button
                    type="button"
                    onMouseDown={(e) => {
                      e.preventDefault();
                      setDirectoryRetryTick((c) => c + 1);
                    }}
                    className="shrink-0 font-semibold underline hover:text-red-900"
                  >
                    Retry
                  </button>
                </li>
              ) : (
                <>
                  {hasSearched && suggestions.length === 0 && (
                    <li className="px-3 py-2 text-xs text-slate-500">
                      No colleges found matching &ldquo;{collegeQuery.trim()}&rdquo; in{' '}
                      {selectedCity}.
                    </li>
                  )}
                  {suggestions.map((col, idx) => (
                    <li
                      key={col.id}
                      role="option"
                      aria-selected={value.collegeId === col.id}
                      onMouseDown={(e) => {
                        e.preventDefault();
                        handleSelectVerifiedCollege(col);
                      }}
                      onClick={() => handleSelectVerifiedCollege(col)}
                      className={`cursor-pointer border-b border-slate-50 px-3 py-2 text-xs transition last:border-b-0 ${
                        activeIdx === idx
                          ? 'bg-indigo-50 text-indigo-900'
                          : 'text-slate-700 hover:bg-slate-50'
                      }`}
                    >
                      <p className="font-semibold text-slate-900">{col.name}</p>
                      <p className="mt-0.5 text-[10px] text-slate-500">
                        {col.city}, {col.state}
                        {col.aisheCode ? ` • ${col.aisheCode}` : ''}
                      </p>
                    </li>
                  ))}
                  <li
                    role="option"
                    aria-selected={false}
                    onMouseDown={(e) => {
                      e.preventDefault();
                      handleEnableManualMode();
                    }}
                    onClick={handleEnableManualMode}
                    className={`flex cursor-pointer items-center gap-1.5 border-t border-slate-100 px-3 py-2.5 text-xs font-semibold text-indigo-700 transition ${
                      activeIdx === suggestions.length
                        ? 'bg-indigo-50'
                        : 'hover:bg-indigo-50/70'
                    }`}
                  >
                    <PlusCircle className="h-3.5 w-3.5 shrink-0" />
                    My college is not listed – Add manually
                  </li>
                </>
              )}
            </ul>
          )}

          {selectedState && selectedCity && !value.collegeId && (
            <button
              type="button"
              onClick={handleEnableManualMode}
              className="mt-1.5 inline-flex items-center gap-1 text-[11px] font-semibold text-indigo-600 hover:text-indigo-800"
            >
              <PlusCircle className="h-3 w-3" />
              My college is not listed – Add manually
            </button>
          )}
        </div>
      ) : (
        <div className="space-y-2.5 rounded-lg border border-amber-200 bg-amber-50/50 p-3">
          <div className="flex items-center justify-between gap-2">
            <label
              htmlFor={`${uid}-custom-college`}
              className="text-xs font-semibold text-slate-800"
            >
              Enter College Name ({selectedCity}, {selectedState}){' '}
              <span className="text-red-500">*</span>
            </label>
            <button
              type="button"
              onClick={() => {
                setCustomCollegeInput('');
                setCollegeQuery('');
                onChange({
                  state: selectedState,
                  city: selectedCity,
                  collegeSelectionType: '',
                  collegeId: null,
                  collegeSubmissionId: null,
                  collegeName: '',
                  customCollegeName: '',
                });
              }}
              className="text-[11px] font-semibold text-indigo-600 hover:underline"
            >
              Search Directory Instead
            </button>
          </div>

          <input
            id={`${uid}-custom-college`}
            type="text"
            required
            value={customCollegeInput}
            onChange={(e) => {
              const nextVal = e.target.value;
              setCustomCollegeInput(nextVal);
              onChange({
                state: selectedState,
                city: selectedCity,
                collegeSelectionType: 'custom_pending',
                collegeId: null,
                collegeSubmissionId: null,
                collegeName: nextVal,
                customCollegeName: nextVal,
              });
            }}
            placeholder="Type full official college name"
            className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs text-slate-900 outline-none focus:border-indigo-500 focus:ring-2 focus:ring-indigo-100"
          />

          <p className="flex items-start gap-1.5 text-[11px] text-amber-800">
            <AlertCircle className="mt-0.5 h-3.5 w-3.5 shrink-0" />
            <span>
              Your account will be created immediately with status{' '}
              <strong>custom_pending</strong> while an administrator verifies
              your college.
            </span>
          </p>

          {checkingSimilar && (
            <p className="flex items-center gap-1 text-[11px] text-slate-500">
              <Loader2 className="h-3 w-3 animate-spin" />
              Checking for existing colleges in {selectedCity}...
            </p>
          )}

          {hasSimilarSuggestions && (
            <div className="space-y-2 rounded-lg border border-indigo-200 bg-white p-2.5">
              <p className="flex items-center gap-1 text-[11px] font-semibold text-indigo-800">
                <Sparkles className="h-3.5 w-3.5" />
                Possible matches found in {selectedCity} — click to select:
              </p>

              {similarMatches.approvedMatches.map((col) => (
                <button
                  key={col.id}
                  type="button"
                  onClick={() => handleSelectVerifiedCollege(col)}
                  className="flex w-full items-center justify-between gap-2 rounded-md border border-emerald-200 bg-emerald-50/70 px-2.5 py-1.5 text-left text-[11px] transition hover:bg-emerald-100"
                >
                  <span className="font-semibold text-emerald-900">
                    {col.name}
                  </span>
                  <span className="shrink-0 font-semibold text-emerald-700">
                    Select Verified
                  </span>
                </button>
              ))}

              {similarMatches.pendingMatches.map((sub) => (
                <button
                  key={sub.id}
                  type="button"
                  onClick={() => handleSelectPendingMatch(sub)}
                  className="flex w-full items-center justify-between gap-2 rounded-md border border-amber-200 bg-amber-50/70 px-2.5 py-1.5 text-left text-[11px] transition hover:bg-amber-100"
                >
                  <span className="font-medium text-amber-900">
                    {sub.name} ({sub.studentCount} student
                    {sub.studentCount === 1 ? '' : 's'})
                  </span>
                  <span className="shrink-0 font-semibold text-amber-800">
                    Join Pending
                  </span>
                </button>
              ))}
            </div>
          )}
        </div>
      )}
    </div>
  );
}
