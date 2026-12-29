import {
  AlertCircle,
  ArrowLeft,
  ArrowRight,
  Calendar,
  Check,
  CheckCircle2,
  ClipboardCheck,
  Info,
  Loader2,
  MapPin,
  Plus,
  QrCode,
  Sparkles,
  Ticket,
  Trash2,
  User,
  Users,
  X,
} from 'lucide-react';
import { motion, useReducedMotion } from 'motion/react';
import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  DEFAULT_REQUIRED_FIELDS,
  DEPARTMENT_OPTIONS,
} from '../data/initialData';
import {
  getAvailableSeats,
  joinEventWaitlist,
  registerStudentForEvent,
} from '../services/eventService';
import { validatePhoneNumber } from '../utils/validation';
import ParticipantFieldsGroup from './ParticipantFieldsGroup';

const STEPS = [
  { id: 1, title: 'Registration Type' },
  { id: 2, title: 'Participant Info' },
  { id: 3, title: 'Review' },
  { id: 4, title: 'Confirm' },
];

const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

function resolveUserDepartment(rawDept) {
  if (!rawDept) return { department: '', customDepartment: '' };
  if (DEPARTMENT_OPTIONS.includes(rawDept)) {
    return { department: rawDept, customDepartment: '' };
  }
  const lower = rawDept.toLowerCase();
  if (lower.includes('computer science')) {
    return {
      department: 'Computer Science and Engineering',
      customDepartment: '',
    };
  }
  if (lower.includes('information science')) {
    return {
      department: 'Information Science and Engineering',
      customDepartment: '',
    };
  }
  if (lower.includes('artificial intelligence')) {
    return {
      department: 'Artificial Intelligence and Machine Learning',
      customDepartment: '',
    };
  }
  return { department: 'Other', customDepartment: rawDept };
}

function createPrefilledParticipant(user) {
  const deptInfo = resolveUserDepartment(user?.department || '');
  return {
    name: user?.name || '',
    email: user?.email || '',
    phone: user?.phone || '',
    usn: user?.usn || '',
    department: deptInfo.department,
    customDepartment: deptInfo.customDepartment,
    academicYear: user?.year || '',
    college: user?.college || '',
  };
}

function createEmptyMember(defaultCollege = '') {
  return {
    name: '',
    email: '',
    phone: '',
    usn: '',
    department: '',
    customDepartment: '',
    academicYear: '',
    college: defaultCollege,
  };
}

function resolveFinalDepartment(participant) {
  if (participant.department === 'Other') {
    return (participant.customDepartment || '').trim() || 'Other';
  }
  return participant.department;
}

function validateParticipant(participant, requiredFields) {
  const errs = {};
  const isReq = (key) =>
    requiredFields.length === 0 || requiredFields.includes(key);

  if (isReq('name') && !String(participant.name || '').trim()) {
    errs.name = 'Full name is required.';
  }

  const email = String(participant.email || '').trim();
  if (isReq('email') && !email) {
    errs.email = 'Email address is required.';
  } else if (email && !EMAIL_REGEX.test(email)) {
    errs.email = 'Enter a valid email address.';
  }

  const phoneResult = validatePhoneNumber(participant.phone, {
    required: isReq('phone'),
  });
  if (!phoneResult.isValid) {
    errs.phone = phoneResult.error;
  }

  if (isReq('usn') && !String(participant.usn || '').trim()) {
    errs.usn = 'USN / Student ID is required.';
  }

  if (isReq('department') && !String(participant.department || '').trim()) {
    errs.department = 'Department is required.';
  } else if (
    participant.department === 'Other' &&
    !String(participant.customDepartment || '').trim()
  ) {
    errs.customDepartment = 'Please enter your custom department name.';
  }

  if (
    isReq('academicYear') &&
    !String(participant.academicYear || '').trim()
  ) {
    errs.academicYear = 'Academic year is required.';
  }

  if (isReq('college') && !String(participant.college || '').trim()) {
    errs.college = 'College name is required.';
  }

  return errs;
}

function RegistrationWizard({ event, user, mode = 'register', onClose, onSuccess }) {
  const shouldReduceMotion = useReducedMotion();
  const isWaitlist = mode === 'waitlist';
  const defaultType =
    event.registrationType === 'team' ? 'team' : 'individual';
  const initialMemberCount =
    defaultType === 'team'
      ? Math.max(1, (Number(event.minTeamSize) || 2) - 1)
      : 0;

  const [step, setStep] = useState(1);
  const [registrationType, setRegistrationType] = useState(defaultType);
  const [individualForm, setIndividualForm] = useState(() =>
    createPrefilledParticipant(user)
  );
  const [teamName, setTeamName] = useState('');
  const [teamDescription, setTeamDescription] = useState('');
  const [teamCollege, setTeamCollege] = useState(user?.college || '');
  const [teamLeader, setTeamLeader] = useState(() =>
    createPrefilledParticipant(user)
  );
  const [members, setMembers] = useState(() =>
    Array.from({ length: initialMemberCount }, () =>
      createEmptyMember(user?.college || '')
    )
  );

  const [stepErrors, setStepErrors] = useState({});
  const [submitError, setSubmitError] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [completedRegistration, setCompletedRegistration] = useState(null);

  useEffect(() => {
    function handleEsc(e) {
      if (e.key === 'Escape') onClose();
    }
    document.addEventListener('keydown', handleEsc);
    document.body.style.overflow = 'hidden';
    return () => {
      document.removeEventListener('keydown', handleEsc);
      document.body.style.overflow = '';
    };
  }, [onClose]);

  const availableSeats = getAvailableSeats(event);
  const requiredFields =
    Array.isArray(event.requiredFields) && event.requiredFields.length > 0
      ? event.requiredFields
      : DEFAULT_REQUIRED_FIELDS;

  const minTeamSize = Math.max(2, Number(event.minTeamSize) || 2);
  const maxTeamSize = Math.max(minTeamSize, Number(event.maxTeamSize) || 4);
  const currentTeamSize = 1 + members.length;

  function handleSelectRegistrationType(nextType) {
    setRegistrationType(nextType);
    setStepErrors({});
    if (nextType === 'team' && members.length < minTeamSize - 1) {
      const needed = minTeamSize - 1 - members.length;
      setMembers((prev) => [
        ...prev,
        ...Array.from({ length: needed }, () =>
          createEmptyMember(teamCollege || user?.college || '')
        ),
      ]);
    }
  }

  function handleAddMember() {
    if (currentTeamSize >= maxTeamSize) return;
    setMembers((prev) => [
      ...prev,
      createEmptyMember(teamCollege || teamLeader.college || ''),
    ]);
  }

  function handleRemoveMember(index) {
    if (currentTeamSize <= minTeamSize) return;
    setMembers((prev) => prev.filter((_, idx) => idx !== index));
    setStepErrors((prev) => {
      const next = { ...prev };
      delete next.teamError;
      return next;
    });
  }

  function handleNextStep() {
    setSubmitError('');

    if (step === 1) {
      const neededSeats = registrationType === 'team' ? minTeamSize : 1;
      if (!isWaitlist && availableSeats < neededSeats) {
        setSubmitError(
          `Insufficient seats: ${availableSeats} seat(s) remaining, but ${neededSeats} required.`
        );
        return;
      }
      setStep(2);
      return;
    }

    if (step === 2) {
      if (registrationType === 'individual') {
        const indErrors = validateParticipant(individualForm, requiredFields);
        if (Object.keys(indErrors).length > 0) {
          setStepErrors({ individual: indErrors });
          return;
        }
        setStepErrors({});
        setStep(3);
        return;
      }

      // Team validation
      const nextErrors = { members: [] };
      let hasError = false;

      if (event.requireTeamName && !teamName.trim()) {
        nextErrors.teamName = 'Team name is required for this event.';
        hasError = true;
      }

      if (requiredFields.includes('college') && !teamCollege.trim() && !teamLeader.college.trim()) {
        nextErrors.teamCollege = 'College name is required.';
        hasError = true;
      }

      if (currentTeamSize < minTeamSize || currentTeamSize > maxTeamSize) {
        nextErrors.teamError = `Team size must be between ${minTeamSize} and ${maxTeamSize} participants (including Team Leader).`;
        hasError = true;
      }

      if (currentTeamSize > availableSeats) {
        nextErrors.teamError = `Only ${availableSeats} seat(s) remaining in this event, but your team has ${currentTeamSize} participants.`;
        hasError = true;
      }

      const leaderWithCollege = {
        ...teamLeader,
        college: teamLeader.college || teamCollege,
      };
      const leaderErrors = validateParticipant(leaderWithCollege, requiredFields);
      if (Object.keys(leaderErrors).length > 0) {
        nextErrors.leader = leaderErrors;
        hasError = true;
      }

      const memberErrorsList = members.map((member) => {
        const merged = {
          ...member,
          college: member.college || teamCollege,
        };
        const mErr = validateParticipant(merged, requiredFields);
        if (Object.keys(mErr).length > 0) hasError = true;
        return mErr;
      });
      nextErrors.members = memberErrorsList;

      // Duplicate email & USN checks across [leader, ...members]
      const allParticipants = [leaderWithCollege, ...members];
      const emailMap = new Map();
      const usnMap = new Map();

      allParticipants.forEach((p, idx) => {
        const em = String(p.email || '').trim().toLowerCase();
        const usn = String(p.usn || '').trim().toUpperCase();

        if (em) {
          if (emailMap.has(em)) {
            hasError = true;
            const msg = 'Duplicate email address within the same team.';
            if (idx === 0) {
              nextErrors.leader = { ...(nextErrors.leader || {}), email: msg };
            } else {
              nextErrors.members[idx - 1] = {
                ...(nextErrors.members[idx - 1] || {}),
                email: msg,
              };
            }
          } else {
            emailMap.set(em, idx);
          }
        }

        if (usn) {
          if (usnMap.has(usn)) {
            hasError = true;
            const msg = 'Duplicate USN / Student ID within the same team.';
            if (idx === 0) {
              nextErrors.leader = { ...(nextErrors.leader || {}), usn: msg };
            } else {
              nextErrors.members[idx - 1] = {
                ...(nextErrors.members[idx - 1] || {}),
                usn: msg,
              };
            }
          } else {
            usnMap.set(usn, idx);
          }
        }
      });

      if (hasError) {
        setStepErrors(nextErrors);
        return;
      }

      setStepErrors({});
      setStep(3);
      return;
    }

    if (step === 3) {
      setStep(4);
    }
  }

  async function handleConfirmSubmit() {
    if (submitting) return;
    setSubmitError('');
    setSubmitting(true);

    const payload =
      registrationType === 'team'
        ? {
            registrationType: 'team',
            teamName: teamName.trim(),
            teamDescription: teamDescription.trim(),
            teamLeader: {
              ...teamLeader,
              college: (teamLeader.college || teamCollege).trim(),
              department: resolveFinalDepartment(teamLeader),
            },
            members: members.map((member) => ({
              ...member,
              college: (member.college || teamCollege).trim(),
              department: resolveFinalDepartment(member),
            })),
          }
        : {
            registrationType: 'individual',
            participant: {
              ...individualForm,
              department: resolveFinalDepartment(individualForm),
            },
          };

    try {
      const result = isWaitlist
        ? await joinEventWaitlist(event.id, payload)
        : await registerStudentForEvent(event.id, payload);
      if (!result.success) {
        setSubmitError(
          result.message ||
            (isWaitlist
              ? 'Unable to join waitlist.'
              : 'Unable to complete registration.')
        );
        return;
      }

      const record = isWaitlist
        ? {
            ...result.entry,
            id: result.entry?.waitlistCode || result.entry?.id,
          }
        : result.registration;

      setCompletedRegistration(record);
      if (onSuccess) {
        onSuccess(record);
      }
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/55 p-3 backdrop-blur-xs sm:p-5"
      role="dialog"
      aria-modal="true"
      aria-labelledby="reg-modal-title"
    >
      <div className="animate-modal-enter flex max-h-[92vh] w-full max-w-3xl flex-col overflow-hidden rounded-2xl border border-slate-200/90 bg-white shadow-2xl">
        {/* Header */}
        <div className="flex items-start justify-between gap-4 border-b border-slate-100 bg-slate-50/70 px-6 py-4">
          <div className="min-w-0">
            <span className="inline-flex items-center gap-1.5 rounded-full bg-indigo-50 px-2.5 py-0.5 text-[11px] font-semibold text-indigo-700 ring-1 ring-indigo-100">
              {event.category} • {availableSeats} seat(s) left
            </span>
            <h2
              id="reg-modal-title"
              className="mt-1 truncate text-lg font-bold text-slate-900"
            >
              {isWaitlist ? 'Join Waitlist' : 'Register'} for {event.title}
            </h2>
            <p className="mt-0.5 flex flex-wrap items-center gap-x-3 text-xs text-slate-500">
              <span className="inline-flex items-center gap-1">
                <Calendar className="h-3.5 w-3.5" />
                {event.date} • {event.time}
              </span>
              <span className="inline-flex items-center gap-1">
                <MapPin className="h-3.5 w-3.5" />
                {event.venue}
              </span>
            </p>
          </div>

          <button
            type="button"
            onClick={onClose}
            aria-label="Close registration modal"
            className="rounded-xl p-2 text-slate-400 transition-colors hover:bg-slate-200/60 hover:text-slate-700"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        {/* Step Progress Indicator */}
        {!completedRegistration && (
          <div className="border-b border-slate-100 bg-white px-6 py-3.5">
            <div className="grid grid-cols-4 gap-2">
              {STEPS.map((s) => {
                const isDone = step > s.id;
                const isCurrent = step === s.id;
                return (
                  <div key={s.id} className="flex items-center gap-2">
                    <div
                      className={`flex h-7 w-7 shrink-0 items-center justify-center rounded-full text-xs font-bold transition-colors ${
                        isDone
                          ? 'bg-emerald-500 text-white'
                          : isCurrent
                            ? 'bg-indigo-600 text-white ring-4 ring-indigo-50'
                            : 'bg-slate-100 text-slate-400'
                      }`}
                    >
                      {isDone ? <Check className="h-3.5 w-3.5" /> : s.id}
                    </div>
                    <span
                      className={`hidden truncate text-xs font-semibold sm:block ${
                        isCurrent
                          ? 'text-indigo-700'
                          : isDone
                            ? 'text-emerald-700'
                            : 'text-slate-400'
                      }`}
                    >
                      {s.title}
                    </span>
                  </div>
                );
              })}
            </div>
          </div>
        )}

        {/* Modal Body */}
        <div className="flex-1 overflow-y-auto p-6">
          {submitError && (
            <div className="mb-4 flex items-start gap-2.5 rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-xs font-medium text-red-700">
              <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
              <span>{submitError}</span>
            </div>
          )}

          {completedRegistration ? (
            <motion.div
              initial={
                shouldReduceMotion
                  ? false
                  : { opacity: 0, scale: 0.94, y: 12 }
              }
              animate={{ opacity: 1, scale: 1, y: 0 }}
              transition={{ duration: 0.35, ease: [0.22, 1, 0.36, 1] }}
              className="py-5 text-center"
            >
              {/* Animated 3D Ticket / Checkmark Emblem (triggered only after real API success) */}
              <div className="relative mx-auto flex h-20 w-20 items-center justify-center">
                {!shouldReduceMotion && (
                  <motion.div
                    initial={{ scale: 0.6, opacity: 0 }}
                    animate={{ scale: [0.85, 1.15, 1], opacity: [0, 0.5, 0] }}
                    transition={{ duration: 1.1, ease: 'easeOut' }}
                    className="absolute inset-0 rounded-full bg-emerald-400/35"
                  />
                )}
                <motion.div
                  initial={
                    shouldReduceMotion
                      ? false
                      : { rotateY: -90, scale: 0.5, opacity: 0 }
                  }
                  animate={{ rotateY: 0, scale: 1, opacity: 1 }}
                  transition={{
                    type: 'spring',
                    stiffness: 260,
                    damping: 18,
                  }}
                  className="relative flex h-16 w-16 items-center justify-center rounded-2xl bg-gradient-to-br from-emerald-500 to-teal-600 text-white shadow-lg shadow-emerald-600/25"
                >
                  <CheckCircle2 className="h-9 w-9" />
                  <span className="animate-float-subtle absolute -top-2 -right-2 flex h-7 w-7 items-center justify-center rounded-xl bg-indigo-600 text-white shadow-md ring-2 ring-white">
                    <Ticket className="h-3.5 w-3.5" />
                  </span>
                </motion.div>
              </div>

              <div className="mt-4 inline-flex items-center gap-1.5 rounded-full bg-emerald-50 px-3 py-1 text-[11px] font-semibold text-emerald-700 ring-1 ring-emerald-200">
                <Sparkles className="h-3.5 w-3.5" />
                {isWaitlist
                  ? 'Waitlist Entry Confirmed'
                  : 'Registration Confirmed'}
              </div>

              <h3 className="mt-3 text-xl font-bold text-slate-900">
                {isWaitlist
                  ? 'Added to Smart Waitlist!'
                  : 'Registration Submitted!'}
              </h3>
              <p className="mx-auto mt-1.5 max-w-md text-sm text-slate-600">
                Your registration for{' '}
                <strong className="text-slate-900">{event.title}</strong> has
                been recorded with status{' '}
                <span className="font-semibold text-amber-700 uppercase">
                  {completedRegistration.status}
                </span>
                .
              </p>

              <div className="mx-auto mt-6 max-w-md rounded-2xl border border-slate-200 bg-slate-50/80 p-4 text-left text-xs shadow-2xs">
                <div className="flex items-center justify-between border-b border-slate-200 pb-2.5">
                  <span className="text-slate-500">
                    {isWaitlist ? 'Waitlist ID' : 'Registration ID'}
                  </span>
                  <code className="rounded bg-white px-2 py-0.5 font-mono font-bold text-indigo-700 ring-1 ring-slate-200">
                    {completedRegistration.id}
                  </code>
                </div>
                <div className="mt-2.5 flex items-center justify-between">
                  <span className="text-slate-500">Type</span>
                  <span className="font-semibold text-slate-900 capitalize">
                    {completedRegistration.registrationType}
                  </span>
                </div>
                {completedRegistration.teamName && (
                  <div className="mt-2 flex items-center justify-between">
                    <span className="text-slate-500">Team Name</span>
                    <span className="font-semibold text-slate-900">
                      {completedRegistration.teamName}
                    </span>
                  </div>
                )}
                <div className="mt-2 flex items-center justify-between">
                  <span className="text-slate-500">Participants Reserved</span>
                  <span className="font-semibold text-slate-900">
                    {completedRegistration.participantCount}
                  </span>
                </div>
              </div>

              {!isWaitlist && (
                <div className="mt-5 flex flex-wrap items-center justify-center gap-2.5">
                  <Link
                    to="/student/passes"
                    onClick={onClose}
                    className="btn-interactive inline-flex items-center gap-1.5 rounded-xl bg-gradient-to-r from-indigo-600 to-violet-600 px-4 py-2 text-xs font-semibold text-white shadow-sm hover:from-indigo-500 hover:to-violet-500"
                  >
                    <QrCode className="h-3.5 w-3.5" />
                    View Event Pass
                  </Link>
                  <Link
                    to="/student/registrations"
                    onClick={onClose}
                    className="btn-interactive inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-4 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50"
                  >
                    Track Registration Status
                  </Link>
                </div>
              )}
              {!isWaitlist &&
                completedRegistration.status !== 'approved' && (
                  <p className="mt-2 text-[11px] text-slate-500">
                    Digital QR pass activates on My Event Passes as soon as an
                    admin approves your registration.
                  </p>
                )}
            </motion.div>
          ) : step === 1 ? (
            <div className="space-y-5">
              {event.registrationInstructions && (
                <div className="flex items-start gap-3 rounded-xl border border-indigo-100 bg-indigo-50/60 p-4 text-xs text-indigo-900">
                  <Info className="mt-0.5 h-4 w-4 shrink-0 text-indigo-600" />
                  <div>
                    <p className="font-semibold">Registration Guidelines</p>
                    <p className="mt-1 leading-relaxed text-indigo-800">
                      {event.registrationInstructions}
                    </p>
                  </div>
                </div>
              )}

              <div>
                <h3 className="text-sm font-bold text-slate-900">
                  Select Registration Type
                </h3>
                <p className="mt-0.5 text-xs text-slate-500">
                  {event.registrationType === 'both'
                    ? 'This event supports both Individual and Team registrations.'
                    : event.registrationType === 'team'
                      ? `This event requires a Team registration (${minTeamSize}–${maxTeamSize} participants).`
                      : 'This event accepts Individual participant registrations.'}
                </p>

                <div
                  className={`mt-4 grid grid-cols-1 gap-4 ${
                    event.registrationType === 'both' ? 'sm:grid-cols-2' : ''
                  }`}
                >
                  {(event.registrationType === 'individual' ||
                    event.registrationType === 'both') && (
                    <button
                      type="button"
                      onClick={() => handleSelectRegistrationType('individual')}
                      className={`flex items-start gap-3.5 rounded-2xl border p-4 text-left transition-all ${
                        registrationType === 'individual'
                          ? 'border-indigo-600 bg-indigo-50/50 ring-2 ring-indigo-100'
                          : 'border-slate-200 bg-white hover:border-slate-300'
                      }`}
                    >
                      <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-indigo-100 text-indigo-600">
                        <User className="h-5 w-5" />
                      </div>
                      <div>
                        <p className="text-sm font-bold text-slate-900">
                          Individual Registration
                        </p>
                        <p className="mt-1 text-xs text-slate-500">
                          Register yourself as a single participant (1 seat).
                        </p>
                      </div>
                    </button>
                  )}

                  {(event.registrationType === 'team' ||
                    event.registrationType === 'both') && (
                    <button
                      type="button"
                      onClick={() => handleSelectRegistrationType('team')}
                      className={`flex items-start gap-3.5 rounded-2xl border p-4 text-left transition-all ${
                        registrationType === 'team'
                          ? 'border-indigo-600 bg-indigo-50/50 ring-2 ring-indigo-100'
                          : 'border-slate-200 bg-white hover:border-slate-300'
                      }`}
                    >
                      <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-violet-100 text-violet-600">
                        <Users className="h-5 w-5" />
                      </div>
                      <div>
                        <p className="text-sm font-bold text-slate-900">
                          Team Registration
                        </p>
                        <p className="mt-1 text-xs text-slate-500">
                          Register a team of {minTeamSize}–{maxTeamSize}{' '}
                          participants (you as Team Leader + members).
                        </p>
                      </div>
                    </button>
                  )}
                </div>
              </div>
            </div>
          ) : step === 2 && registrationType === 'individual' ? (
            <div className="space-y-4">
              <div>
                <h3 className="text-sm font-bold text-slate-900">
                  Participant Details
                </h3>
                <p className="text-xs text-slate-500">
                  Pre-filled from your student profile. Verify and complete all
                  mandatory fields.
                </p>
              </div>

              <ParticipantFieldsGroup
                prefix="ind"
                values={individualForm}
                errors={stepErrors.individual || {}}
                requiredFields={requiredFields}
                onChange={(field, val) => {
                  setIndividualForm((prev) => ({ ...prev, [field]: val }));
                  setStepErrors((prev) => ({
                    ...prev,
                    individual: {
                      ...(prev.individual || {}),
                      [field]: '',
                    },
                  }));
                }}
              />
            </div>
          ) : step === 2 && registrationType === 'team' ? (
            <div className="space-y-6">
              {stepErrors.teamError && (
                <div className="rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-xs font-semibold text-red-700">
                  {stepErrors.teamError}
                </div>
              )}

              {/* Section A: Team Information */}
              <section className="space-y-3.5 rounded-2xl border border-slate-200/90 bg-slate-50/60 p-4">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <h3 className="text-xs font-bold tracking-wide text-indigo-900 uppercase">
                    Section A — Team Information
                  </h3>
                  <span className="rounded-full bg-indigo-100 px-2.5 py-0.5 text-[11px] font-semibold text-indigo-800">
                    Team Size: {currentTeamSize} (Min {minTeamSize}, Max{' '}
                    {maxTeamSize})
                  </span>
                </div>

                <div className="grid grid-cols-1 gap-3.5 sm:grid-cols-2">
                  <div>
                    <label
                      htmlFor="team-name"
                      className="mb-1 block text-xs font-semibold text-slate-700"
                    >
                      Team Name{' '}
                      {event.requireTeamName && (
                        <span className="text-red-500">*</span>
                      )}
                    </label>
                    <input
                      id="team-name"
                      value={teamName}
                      onChange={(e) => {
                        setTeamName(e.target.value);
                        setStepErrors((prev) => ({ ...prev, teamName: '' }));
                      }}
                      placeholder="e.g., Code Warriors"
                      className={`w-full rounded-xl border bg-white px-3.5 py-2.5 text-sm outline-none transition focus:ring-2 ${
                        stepErrors.teamName
                          ? 'border-red-300 focus:border-red-500 focus:ring-red-100'
                          : 'border-slate-300 focus:border-indigo-500 focus:ring-indigo-100'
                      }`}
                    />
                    {stepErrors.teamName && (
                      <p className="mt-1 text-xs text-red-600">
                        {stepErrors.teamName}
                      </p>
                    )}
                  </div>

                  <div>
                    <label
                      htmlFor="team-event-name"
                      className="mb-1 block text-xs font-semibold text-slate-700"
                    >
                      Event Name
                    </label>
                    <input
                      id="team-event-name"
                      value={event.title}
                      readOnly
                      className="w-full rounded-xl border border-slate-200 bg-slate-100 px-3.5 py-2.5 text-sm font-medium text-slate-600"
                    />
                  </div>

                  <div>
                    <label
                      htmlFor="team-college"
                      className="mb-1 block text-xs font-semibold text-slate-700"
                    >
                      College Name <span className="text-red-500">*</span>
                    </label>
                    <input
                      id="team-college"
                      value={teamCollege}
                      onChange={(e) => {
                        const val = e.target.value;
                        setTeamCollege(val);
                        setTeamLeader((prev) => ({
                          ...prev,
                          college: prev.college || val,
                        }));
                        setStepErrors((prev) => ({ ...prev, teamCollege: '' }));
                      }}
                      placeholder="Enter college name"
                      className={`w-full rounded-xl border bg-white px-3.5 py-2.5 text-sm outline-none transition focus:ring-2 ${
                        stepErrors.teamCollege
                          ? 'border-red-300 focus:border-red-500 focus:ring-red-100'
                          : 'border-slate-300 focus:border-indigo-500 focus:ring-indigo-100'
                      }`}
                    />
                    {stepErrors.teamCollege && (
                      <p className="mt-1 text-xs text-red-600">
                        {stepErrors.teamCollege}
                      </p>
                    )}
                  </div>

                  <div>
                    <label
                      htmlFor="team-desc"
                      className="mb-1 block text-xs font-semibold text-slate-700"
                    >
                      Team Description (Optional)
                    </label>
                    <input
                      id="team-desc"
                      value={teamDescription}
                      onChange={(e) => setTeamDescription(e.target.value)}
                      placeholder="Brief project idea or team note"
                      className="w-full rounded-xl border border-slate-300 bg-white px-3.5 py-2.5 text-sm outline-none transition focus:border-indigo-500 focus:ring-2 focus:ring-indigo-100"
                    />
                  </div>
                </div>
              </section>

              {/* Section B: Team Leader Details */}
              <section className="space-y-3.5 rounded-2xl border border-indigo-200/70 bg-white p-4">
                <div className="flex items-center justify-between gap-2">
                  <h3 className="text-xs font-bold tracking-wide text-indigo-900 uppercase">
                    Section B — Team Leader (Participant 1)
                  </h3>
                  <span className="rounded-full bg-emerald-50 px-2.5 py-0.5 text-[11px] font-semibold text-emerald-700">
                    Assigned to You
                  </span>
                </div>

                <ParticipantFieldsGroup
                  prefix="leader"
                  values={teamLeader}
                  errors={stepErrors.leader || {}}
                  requiredFields={requiredFields}
                  onChange={(field, val) => {
                    setTeamLeader((prev) => ({ ...prev, [field]: val }));
                    setStepErrors((prev) => ({
                      ...prev,
                      leader: {
                        ...(prev.leader || {}),
                        [field]: '',
                      },
                    }));
                  }}
                />
              </section>

              {/* Section C: Team Member Details */}
              <section className="space-y-4">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <h3 className="text-xs font-bold tracking-wide text-slate-800 uppercase">
                      Section C — Team Members ({members.length} added)
                    </h3>
                    <p className="text-xs text-slate-500">
                      Add details for each remaining teammate (Member 2 through
                      Member {maxTeamSize}).
                    </p>
                  </div>

                  <button
                    type="button"
                    disabled={
                      currentTeamSize >= maxTeamSize ||
                      currentTeamSize >= availableSeats
                    }
                    onClick={handleAddMember}
                    className="inline-flex items-center gap-1.5 rounded-xl bg-indigo-600 px-3.5 py-2 text-xs font-semibold text-white shadow-xs transition hover:bg-indigo-700 disabled:cursor-not-allowed disabled:opacity-50"
                  >
                    <Plus className="h-3.5 w-3.5" />
                    Add Team Member
                  </button>
                </div>

                {members.map((member, index) => (
                  <div
                    key={index}
                    className="space-y-3.5 rounded-2xl border border-slate-200 bg-white p-4 shadow-2xs"
                  >
                    <div className="flex items-center justify-between gap-2 border-b border-slate-100 pb-2.5">
                      <span className="text-xs font-bold text-slate-900">
                        Member {index + 2}
                      </span>
                      <button
                        type="button"
                        disabled={currentTeamSize <= minTeamSize}
                        onClick={() => handleRemoveMember(index)}
                        className="inline-flex items-center gap-1 rounded-lg border border-red-200 bg-red-50 px-2.5 py-1 text-[11px] font-semibold text-red-700 transition hover:bg-red-100 disabled:cursor-not-allowed disabled:opacity-40"
                      >
                        <Trash2 className="h-3 w-3" />
                        Remove Member
                      </button>
                    </div>

                    <ParticipantFieldsGroup
                      prefix={`member-${index + 2}`}
                      values={member}
                      errors={stepErrors.members?.[index] || {}}
                      requiredFields={requiredFields}
                      onChange={(field, val) => {
                        setMembers((prev) =>
                          prev.map((m, i) =>
                            i === index ? { ...m, [field]: val } : m
                          )
                        );
                        setStepErrors((prev) => {
                          const nextMembers = [...(prev.members || [])];
                          nextMembers[index] = {
                            ...(nextMembers[index] || {}),
                            [field]: '',
                          };
                          return { ...prev, members: nextMembers };
                        });
                      }}
                    />
                  </div>
                ))}
              </section>
            </div>
          ) : step === 3 ? (
            <div className="space-y-5">
              <div>
                <h3 className="text-sm font-bold text-slate-900">
                  Review Your Registration
                </h3>
                <p className="text-xs text-slate-500">
                  Verify all participant details before confirming. You can go
                  back to edit any section.
                </p>
              </div>

              <div className="rounded-2xl border border-slate-200 bg-slate-50/70 p-4 text-xs">
                <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                  <p>
                    <span className="text-slate-500">Event:</span>{' '}
                    <strong className="text-slate-900">{event.title}</strong>
                  </p>
                  <p>
                    <span className="text-slate-500">Type:</span>{' '}
                    <strong className="text-slate-900 capitalize">
                      {registrationType}
                    </strong>
                  </p>
                  {registrationType === 'team' && (
                    <>
                      <p>
                        <span className="text-slate-500">Team Name:</span>{' '}
                        <strong className="text-slate-900">
                          {teamName || '—'}
                        </strong>
                      </p>
                      <p>
                        <span className="text-slate-500">Team Size:</span>{' '}
                        <strong className="text-slate-900">
                          {currentTeamSize} participant(s)
                        </strong>
                      </p>
                    </>
                  )}
                </div>
              </div>

              {registrationType === 'individual' ? (
                <div className="rounded-2xl border border-slate-200 bg-white p-4 text-xs">
                  <p className="mb-2.5 font-bold text-slate-900">
                    Participant Details
                  </p>
                  <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                    <p>
                      <span className="text-slate-500">Name:</span>{' '}
                      <strong>{individualForm.name}</strong>
                    </p>
                    <p>
                      <span className="text-slate-500">Email:</span>{' '}
                      <strong>{individualForm.email}</strong>
                    </p>
                    <p>
                      <span className="text-slate-500">Phone:</span>{' '}
                      <strong>{individualForm.phone}</strong>
                    </p>
                    <p>
                      <span className="text-slate-500">USN:</span>{' '}
                      <strong>{individualForm.usn}</strong>
                    </p>
                    <p>
                      <span className="text-slate-500">Department:</span>{' '}
                      <strong>{resolveFinalDepartment(individualForm)}</strong>
                    </p>
                    <p>
                      <span className="text-slate-500">Year:</span>{' '}
                      <strong>{individualForm.academicYear}</strong>
                    </p>
                    <p className="sm:col-span-2">
                      <span className="text-slate-500">College:</span>{' '}
                      <strong>{individualForm.college}</strong>
                    </p>
                  </div>
                </div>
              ) : (
                <div className="space-y-3">
                  {[
                    { label: 'Team Leader (Participant 1)', data: teamLeader },
                    ...members.map((m, idx) => ({
                      label: `Member ${idx + 2}`,
                      data: m,
                    })),
                  ].map((entry) => (
                    <div
                      key={entry.label}
                      className="rounded-2xl border border-slate-200 bg-white p-4 text-xs"
                    >
                      <p className="mb-2 font-bold text-indigo-700">
                        {entry.label}
                      </p>
                      <div className="grid grid-cols-1 gap-1.5 sm:grid-cols-2">
                        <p>
                          <span className="text-slate-500">Name:</span>{' '}
                          <strong>{entry.data.name}</strong>
                        </p>
                        <p>
                          <span className="text-slate-500">Email:</span>{' '}
                          <strong>{entry.data.email}</strong>
                        </p>
                        <p>
                          <span className="text-slate-500">Phone:</span>{' '}
                          <strong>{entry.data.phone}</strong>
                        </p>
                        <p>
                          <span className="text-slate-500">USN:</span>{' '}
                          <strong>{entry.data.usn}</strong>
                        </p>
                        <p>
                          <span className="text-slate-500">Department:</span>{' '}
                          <strong>{resolveFinalDepartment(entry.data)}</strong>
                        </p>
                        <p>
                          <span className="text-slate-500">Year:</span>{' '}
                          <strong>{entry.data.academicYear}</strong>
                        </p>
                        <p className="sm:col-span-2">
                          <span className="text-slate-500">College:</span>{' '}
                          <strong>{entry.data.college || teamCollege}</strong>
                        </p>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          ) : (
            <div className="space-y-5 py-2">
              <div className="rounded-2xl border border-indigo-200 bg-gradient-to-br from-indigo-50 to-violet-50 p-6">
                <div className="flex items-start gap-3">
                  <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-indigo-600 text-white">
                    <ClipboardCheck className="h-5 w-5" />
                  </div>
                  <div>
                    <h3 className="text-base font-bold text-slate-900">
                      Ready to Confirm Registration
                    </h3>
                    <p className="mt-1 text-xs leading-relaxed text-slate-600">
                      Submitting will reserve{' '}
                      <strong>
                        {registrationType === 'team' ? currentTeamSize : 1}{' '}
                        participant seat(s)
                      </strong>{' '}
                      for <strong>{event.title}</strong>. Your initial status
                      will be set to <strong>Pending</strong> for admin review.
                    </p>
                  </div>
                </div>

                <div className="mt-5 grid grid-cols-2 gap-3 rounded-xl bg-white/80 p-4 text-xs sm:grid-cols-3">
                  <div>
                    <p className="text-slate-500">Registration Type</p>
                    <p className="mt-0.5 font-bold text-slate-900 capitalize">
                      {registrationType}
                    </p>
                  </div>
                  <div>
                    <p className="text-slate-500">Seats Required</p>
                    <p className="mt-0.5 font-bold text-indigo-700">
                      {registrationType === 'team' ? currentTeamSize : 1}
                    </p>
                  </div>
                  <div>
                    <p className="text-slate-500">Remaining After Submit</p>
                    <p className="mt-0.5 font-bold text-emerald-700">
                      {Math.max(
                        0,
                        availableSeats -
                          (registrationType === 'team' ? currentTeamSize : 1)
                      )}
                    </p>
                  </div>
                </div>
              </div>
            </div>
          )}
        </div>

        {/* Footer Controls */}
        <div className="flex items-center justify-between gap-3 border-t border-slate-100 bg-slate-50/70 px-6 py-4">
          {completedRegistration ? (
            <button
              type="button"
              onClick={onClose}
              className="ml-auto rounded-xl bg-indigo-600 px-5 py-2.5 text-sm font-semibold text-white shadow-xs transition hover:bg-indigo-700"
            >
              Done
            </button>
          ) : (
            <>
              <div>
                {step > 1 ? (
                  <button
                    type="button"
                    onClick={() => {
                      setSubmitError('');
                      setStep((s) => Math.max(1, s - 1));
                    }}
                    className="inline-flex items-center gap-1.5 rounded-xl border border-slate-300 bg-white px-4 py-2 text-sm font-medium text-slate-700 transition hover:bg-slate-100"
                  >
                    <ArrowLeft className="h-4 w-4" />
                    Back
                  </button>
                ) : (
                  <button
                    type="button"
                    onClick={onClose}
                    className="rounded-xl border border-slate-300 bg-white px-4 py-2 text-sm font-medium text-slate-700 transition hover:bg-slate-100"
                  >
                    Cancel
                  </button>
                )}
              </div>

              <div>
                {step < 4 ? (
                  <button
                    type="button"
                    onClick={handleNextStep}
                    className="inline-flex items-center gap-1.5 rounded-xl bg-indigo-600 px-5 py-2 text-sm font-semibold text-white shadow-xs transition hover:bg-indigo-700"
                  >
                    Continue
                    <ArrowRight className="h-4 w-4" />
                  </button>
                ) : (
                  <button
                    type="button"
                    disabled={submitting}
                    onClick={handleConfirmSubmit}
                    className="inline-flex items-center gap-1.5 rounded-xl bg-gradient-to-r from-indigo-600 to-violet-600 px-5 py-2.5 text-sm font-semibold text-white shadow-sm transition hover:from-indigo-700 hover:to-violet-700 disabled:cursor-not-allowed disabled:opacity-60"
                  >
                    {submitting ? (
                      <Loader2 className="h-4 w-4 animate-spin" />
                    ) : (
                      <CheckCircle2 className="h-4 w-4" />
                    )}
                    {submitting
                      ? 'Submitting...'
                      : isWaitlist
                        ? 'Join Waitlist'
                        : 'Submit Registration'}
                  </button>
                )}
              </div>
            </>
          )}
        </div>
      </div>
    </div>
  );
}

export default function RegistrationModal({
  isOpen,
  event,
  user,
  mode = 'register',
  onClose,
  onSuccess,
}) {
  if (!isOpen || !event) return null;

  return (
    <RegistrationWizard
      key={`${mode}-${event.id}-${user?.email || 'guest'}`}
      event={event}
      user={user}
      mode={mode}
      onClose={onClose}
      onSuccess={onSuccess}
    />
  );
}
