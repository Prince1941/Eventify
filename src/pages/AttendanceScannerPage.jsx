import jsQR from 'jsqr';
import {
  AlertCircle,
  AlertTriangle,
  Camera,
  CameraOff,
  CheckCircle2,
  ClipboardList,
  Clock,
  ImageUp,
  Keyboard,
  Loader2,
  QrCode,
  ScanLine,
  ShieldAlert,
  ShieldCheck,
  UserCheck,
  Users,
  XCircle,
} from 'lucide-react';
import { useCallback, useEffect, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import {
  getAttendanceDashboard,
  verifyEventPass,
} from '../services/eventService';

function classifyErrorOutcome(err) {
  const msg = String(err?.message || 'Verification failed.');
  const lower = msg.toLowerCase();
  if (err?.status === 409 || lower.includes('already checked in') || lower.includes('already been used')) {
    return { kind: 'duplicate', title: 'Already Checked In', message: msg };
  }
  if (lower.includes('revoked')) {
    return { kind: 'revoked', title: 'Pass Revoked', message: msg };
  }
  if (lower.includes('mismatch') || lower.includes('belongs to')) {
    return { kind: 'wrong_event', title: 'Wrong Event Pass', message: msg };
  }
  if (lower.includes('not approved') || lower.includes('registration status')) {
    return { kind: 'not_approved', title: 'Registration Not Approved', message: msg };
  }
  if (err?.status === 404 || lower.includes('invalid') || lower.includes('unrecognized')) {
    return { kind: 'invalid', title: 'Invalid Event Pass', message: msg };
  }
  return { kind: 'error', title: 'Scan Denied', message: msg };
}

export default function AttendanceScannerPage() {
  const { user } = useAuth();
  const [events, setEvents] = useState([]);
  const [selectedEventId, setSelectedEventId] = useState('');
  const [eventSummary, setEventSummary] = useState(null);
  const [loadingEvents, setLoadingEvents] = useState(true);

  const [manualToken, setManualToken] = useState('');
  const [scanning, setScanning] = useState(false);
  const [cameraActive, setCameraActive] = useState(false);
  const [cameraError, setCameraError] = useState('');
  const [scanResult, setScanResult] = useState(null);
  const [activeToken, setActiveToken] = useState('');
  const [scanHistory, setScanHistory] = useState([]);

  const videoRef = useRef(null);
  const canvasRef = useRef(null);
  const streamRef = useRef(null);
  const rafRef = useRef(null);
  const lastScannedRef = useRef({ value: '', time: 0 });
  const fileInputRef = useRef(null);

  const loadPermittedEvents = useCallback(async (evtId = '') => {
    try {
      const data = await getAttendanceDashboard(
        evtId ? { eventId: evtId } : {}
      );
      const list = Array.isArray(data?.events) ? data.events : [];
      setEvents(list);
      setEventSummary(data?.summary || null);
      setSelectedEventId((prev) => prev || list[0]?.id || '');
    } catch {
      // Ignore initial load failures
    } finally {
      setLoadingEvents(false);
    }
  }, []);

  useEffect(() => {
    const id = setTimeout(() => loadPermittedEvents(), 0);
    return () => clearTimeout(id);
  }, [loadPermittedEvents]);

  useEffect(() => {
    if (!selectedEventId) return undefined;
    const id = setTimeout(() => loadPermittedEvents(selectedEventId), 0);
    return () => clearTimeout(id);
  }, [selectedEventId, loadPermittedEvents]);

  const stopCamera = useCallback(() => {
    if (rafRef.current) {
      cancelAnimationFrame(rafRef.current);
      rafRef.current = null;
    }
    if (streamRef.current) {
      streamRef.current.getTracks().forEach((track) => track.stop());
      streamRef.current = null;
    }
    if (videoRef.current) {
      videoRef.current.srcObject = null;
    }
    setCameraActive(false);
  }, []);

  useEffect(() => {
    return () => stopCamera();
  }, [stopCamera]);

  const submitTokenScan = useCallback(
    async (rawToken, memberEmail = null) => {
      const trimmed = String(rawToken || '').trim();
      if (!trimmed || !selectedEventId || scanning) return;

      setScanning(true);
      setActiveToken(trimmed);

      try {
        const res = await verifyEventPass({
          qrToken: trimmed,
          eventId: selectedEventId,
          ...(memberEmail ? { memberEmail } : {}),
        });

        const outcomeKind = res.requiresMemberSelection
          ? 'team_select'
          : 'valid';

        const resultObj = {
          kind: outcomeKind,
          title: res.requiresMemberSelection
            ? 'Team Pass Verified — Select Member'
            : 'Valid Pass — Attendance Recorded',
          message: res.message,
          data: res,
          scannedAt: new Date().toISOString(),
        };

        setScanResult(resultObj);
        setScanHistory((prev) => [
          {
            id: `${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
            kind: outcomeKind,
            title: resultObj.title,
            detail:
              res.registrationType === 'team'
                ? `${res.teamName || res.registrationId} (${res.pass?.checkedInCount || 0}/${res.pass?.totalParticipants || 1})`
                : `${res.participants?.[0]?.name || res.registrationId}`,
            timestamp: new Date().toLocaleTimeString(),
          },
          ...prev.slice(0, 7),
        ]);

        await loadPermittedEvents(selectedEventId);
      } catch (err) {
        const errResult = classifyErrorOutcome(err);
        setScanResult({
          ...errResult,
          scannedAt: new Date().toISOString(),
        });
        setScanHistory((prev) => [
          {
            id: `${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
            kind: errResult.kind,
            title: errResult.title,
            detail: errResult.message,
            timestamp: new Date().toLocaleTimeString(),
          },
          ...prev.slice(0, 7),
        ]);
      } finally {
        setScanning(false);
      }
    },
    [selectedEventId, scanning, loadPermittedEvents]
  );

  useEffect(() => {
    if (!cameraActive) return undefined;

    function tick() {
      const video = videoRef.current;
      const canvas = canvasRef.current;

      if (!video || !canvas || !streamRef.current) return;

      if (video.readyState === video.HAVE_ENOUGH_DATA) {
        canvas.width = video.videoWidth;
        canvas.height = video.videoHeight;
        const ctx = canvas.getContext('2d', { willReadFrequently: true });
        if (ctx) {
          ctx.drawImage(video, 0, 0, canvas.width, canvas.height);
          const imageData = ctx.getImageData(0, 0, canvas.width, canvas.height);
          const code = jsQR(imageData.data, imageData.width, imageData.height, {
            inversionAttempts: 'dontInvert',
          });

          if (code?.data) {
            const now = Date.now();
            const sameRecent =
              lastScannedRef.current.value === code.data &&
              now - lastScannedRef.current.time < 3000;
            if (!sameRecent) {
              lastScannedRef.current = { value: code.data, time: now };
              setManualToken(code.data);
              submitTokenScan(code.data);
            }
          }
        }
      }

      rafRef.current = requestAnimationFrame(tick);
    }

    rafRef.current = requestAnimationFrame(tick);
    return () => {
      if (rafRef.current) {
        cancelAnimationFrame(rafRef.current);
        rafRef.current = null;
      }
    };
  }, [cameraActive, submitTokenScan]);

  async function startCamera() {
    setCameraError('');
    if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) {
      setCameraError(
        'Camera API is not supported in this browser or context. Use Manual Token Entry or QR Image Upload below.'
      );
      return;
    }

    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        video: { facingMode: { ideal: 'environment' } },
        audio: false,
      });
      streamRef.current = stream;
      if (videoRef.current) {
        videoRef.current.srcObject = stream;
        await videoRef.current.play();
      }
      setCameraActive(true);
    } catch (err) {
      if (err?.name === 'NotAllowedError' || err?.name === 'PermissionDeniedError') {
        setCameraError(
          'Camera permission was denied. Allow camera access in your browser settings or use Manual Token Entry below.'
        );
      } else if (err?.name === 'NotFoundError') {
        setCameraError(
          'No camera device detected. You can paste a QR pass token or upload a QR image below.'
        );
      } else {
        setCameraError(
          err?.message || 'Unable to start camera. Use manual token entry below.'
        );
      }
      stopCamera();
    }
  }

  function handleQrImageUpload(e) {
    const file = e.target.files?.[0];
    if (!file) return;

    const img = new Image();
    const objectUrl = URL.createObjectURL(file);
    img.onload = () => {
      const canvas = document.createElement('canvas');
      canvas.width = img.width;
      canvas.height = img.height;
      const ctx = canvas.getContext('2d');
      ctx.drawImage(img, 0, 0);
      const imageData = ctx.getImageData(0, 0, canvas.width, canvas.height);
      const code = jsQR(imageData.data, imageData.width, imageData.height);
      URL.revokeObjectURL(objectUrl);

      if (code?.data) {
        setManualToken(code.data);
        submitTokenScan(code.data);
      } else {
        setScanResult({
          kind: 'invalid',
          title: 'Unreadable QR Image',
          message: 'No valid QR code pattern could be decoded from the uploaded image.',
          scannedAt: new Date().toISOString(),
        });
      }
    };
    img.onerror = () => {
      URL.revokeObjectURL(objectUrl);
    };
    img.src = objectUrl;
    e.target.value = '';
  }

  const selectedEvent = events.find((evt) => evt.id === selectedEventId);

  return (
    <div className="animate-page-enter space-y-6">
      <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
        <div>
          <div className="inline-flex items-center gap-1.5 rounded-full bg-indigo-50 px-2.5 py-0.5 text-[11px] font-semibold text-indigo-700 ring-1 ring-indigo-100">
            <ScanLine className="h-3.5 w-3.5" />
            Gate Verification • {user?.role}
          </div>
          <h1 className="mt-1.5 text-2xl font-bold tracking-tight text-slate-900">
            Attendance Scanner
          </h1>
          <p className="mt-1 text-sm text-slate-600">
            Scan student QR event passes to validate eligibility and record server-verified check-in.
          </p>
        </div>

        <Link
          to="/admin/attendance"
          className="inline-flex items-center gap-2 self-start rounded-xl border border-slate-300 bg-white px-4 py-2 text-sm font-semibold text-slate-700 shadow-2xs transition hover:bg-slate-50"
        >
          <ClipboardList className="h-4 w-4 text-indigo-600" />
          Attendance Dashboard
        </Link>
      </div>

      {/* Event Selector & Live Event Check-In Meter */}
      <div className="grid grid-cols-1 gap-4 rounded-2xl border border-slate-200/90 bg-white p-5 shadow-xs lg:grid-cols-3 lg:items-center">
        <div className="lg:col-span-2">
          <label
            htmlFor="scanner-event-select"
            className="mb-1.5 block text-xs font-semibold tracking-wider text-slate-500 uppercase"
          >
            Select Event You Manage
          </label>
          {loadingEvents ? (
            <div className="flex items-center gap-2 text-sm text-slate-500">
              <Loader2 className="h-4 w-4 animate-spin text-indigo-600" />
              Loading permitted events...
            </div>
          ) : events.length === 0 ? (
            <p className="text-sm text-red-600">
              No permitted events available for your account.
            </p>
          ) : (
            <select
              id="scanner-event-select"
              value={selectedEventId}
              onChange={(e) => {
                setSelectedEventId(e.target.value);
                setScanResult(null);
              }}
              className="w-full rounded-xl border border-slate-300 bg-slate-50/60 px-3.5 py-2.5 text-sm font-semibold text-slate-900 outline-none transition focus:border-indigo-500 focus:bg-white focus:ring-2 focus:ring-indigo-100"
            >
              {events.map((evt) => (
                <option key={evt.id} value={evt.id}>
                  {evt.title} — {evt.date} ({evt.venue})
                </option>
              ))}
            </select>
          )}
        </div>

        {eventSummary && selectedEvent && (
          <div className="rounded-xl border border-indigo-100 bg-indigo-50/60 px-4 py-3">
            <p className="text-[11px] font-semibold tracking-wider text-indigo-700 uppercase">
              Live Gate Attendance
            </p>
            <div className="mt-1 flex items-baseline justify-between">
              <span className="text-xl font-bold text-slate-900">
                {eventSummary.presentParticipants} /{' '}
                {eventSummary.totalRegisteredParticipants}
              </span>
              <span className="rounded-full bg-white px-2.5 py-0.5 text-xs font-bold text-indigo-700 ring-1 ring-indigo-200">
                {eventSummary.attendancePercentage}% present
              </span>
            </div>
          </div>
        )}
      </div>

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
        {/* Left: Camera Scanner + Manual Fallback */}
        <section className="space-y-4 rounded-2xl border border-slate-200/90 bg-white p-5 shadow-xs">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h2 className="flex items-center gap-2 text-base font-bold text-slate-900">
              <Camera className="h-4 w-4 text-indigo-600" />
              Camera QR Scanner
            </h2>
            <div className="flex flex-wrap gap-2">
              {!cameraActive ? (
                <button
                  type="button"
                  disabled={!selectedEventId}
                  onClick={startCamera}
                  className="inline-flex items-center gap-1.5 rounded-xl bg-indigo-600 px-3.5 py-2 text-xs font-semibold text-white shadow-2xs transition hover:bg-indigo-700 disabled:opacity-50"
                >
                  <Camera className="h-3.5 w-3.5" />
                  Open Camera
                </button>
              ) : (
                <button
                  type="button"
                  onClick={stopCamera}
                  className="inline-flex items-center gap-1.5 rounded-xl border border-red-200 bg-red-50 px-3.5 py-2 text-xs font-semibold text-red-700 transition hover:bg-red-100"
                >
                  <CameraOff className="h-3.5 w-3.5" />
                  Stop Camera
                </button>
              )}

              <button
                type="button"
                disabled={!selectedEventId}
                onClick={() => fileInputRef.current?.click()}
                className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs font-semibold text-slate-700 transition hover:bg-slate-50 disabled:opacity-50"
              >
                <ImageUp className="h-3.5 w-3.5" />
                Scan QR Image
              </button>
              <input
                ref={fileInputRef}
                type="file"
                accept="image/*"
                onChange={handleQrImageUpload}
                className="hidden"
              />
            </div>
          </div>

          {cameraError && (
            <div className="flex items-start gap-2 rounded-xl border border-amber-200 bg-amber-50 px-3.5 py-3 text-xs text-amber-800">
              <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" />
              <span>{cameraError}</span>
            </div>
          )}

          {/* Camera Viewport */}
          <div className="relative flex aspect-video w-full items-center justify-center overflow-hidden rounded-2xl border border-slate-200 bg-slate-900">
            <video
              ref={videoRef}
              playsInline
              muted
              className={`h-full w-full object-cover ${cameraActive ? 'block' : 'hidden'}`}
            />
            <canvas ref={canvasRef} className="hidden" />

            {cameraActive ? (
              <div className="pointer-events-none absolute inset-0 flex items-center justify-center">
                <div className="h-44 w-44 rounded-2xl border-2 border-emerald-400/90 shadow-[0_0_0_9999px_rgba(15,23,42,0.38)]" />
              </div>
            ) : (
              <div className="px-6 text-center text-slate-400">
                <QrCode className="mx-auto mb-2.5 h-10 w-10 text-slate-500" />
                <p className="text-xs font-semibold text-slate-200">
                  Camera Preview Inactive
                </p>
                <p className="mt-1 text-[11px] text-slate-400">
                  Tap &ldquo;Open Camera&rdquo; to scan a student&apos;s QR event pass, upload a QR image, or enter the pass token below.
                </p>
              </div>
            )}
          </div>

          {/* Manual Token Entry Fallback */}
          <form
            onSubmit={(e) => {
              e.preventDefault();
              submitTokenScan(manualToken);
            }}
            className="space-y-2.5 border-t border-slate-100 pt-4"
          >
            <label
              htmlFor="manual-qr-input"
              className="flex items-center gap-1.5 text-xs font-semibold text-slate-700"
            >
              <Keyboard className="h-3.5 w-3.5 text-indigo-600" />
              Manual Token Fallback
            </label>
            <div className="flex flex-col gap-2 sm:flex-row">
              <input
                id="manual-qr-input"
                type="text"
                value={manualToken}
                onChange={(e) => setManualToken(e.target.value)}
                placeholder="Paste EVTIFY-PASS:... or raw token string"
                className="flex-1 rounded-xl border border-slate-300 px-3.5 py-2.5 font-mono text-xs outline-none transition focus:border-indigo-500 focus:ring-2 focus:ring-indigo-100"
              />
              <button
                type="submit"
                disabled={scanning || !manualToken.trim() || !selectedEventId}
                className="inline-flex shrink-0 items-center justify-center gap-1.5 rounded-xl bg-slate-900 px-4 py-2.5 text-xs font-semibold text-white transition hover:bg-slate-800 disabled:opacity-50"
              >
                {scanning ? (
                  <Loader2 className="h-3.5 w-3.5 animate-spin" />
                ) : (
                  <ShieldCheck className="h-3.5 w-3.5" />
                )}
                Validate Pass
              </button>
            </div>
          </form>
        </section>

        {/* Right: Immediate Server Validation Outcome & Team Check-In Panel */}
        <section className="space-y-4">
          <div className="rounded-2xl border border-slate-200/90 bg-white p-5 shadow-xs">
            <h2 className="mb-3 text-base font-bold text-slate-900">
              Validation Result
            </h2>

            {!scanResult ? (
              <div className="rounded-xl border border-dashed border-slate-300 p-10 text-center">
                <ScanLine className="mx-auto mb-2.5 h-9 w-9 text-slate-300" />
                <p className="text-sm font-semibold text-slate-700">
                  Ready to Scan
                </p>
                <p className="mt-1 text-xs text-slate-500">
                  Every scan is verified against MongoDB before recording attendance.
                </p>
              </div>
            ) : (
              <div className="space-y-4">
                <div
                  className={`flex items-start gap-3 rounded-2xl border p-4 ${
                    scanResult.kind === 'valid'
                      ? 'border-emerald-200 bg-emerald-50 text-emerald-900'
                      : scanResult.kind === 'team_select'
                        ? 'border-indigo-200 bg-indigo-50 text-indigo-900'
                        : scanResult.kind === 'duplicate'
                          ? 'border-amber-200 bg-amber-50 text-amber-900'
                          : 'border-red-200 bg-red-50 text-red-900'
                  }`}
                >
                  {scanResult.kind === 'valid' ? (
                    <CheckCircle2 className="mt-0.5 h-5 w-5 shrink-0 text-emerald-600" />
                  ) : scanResult.kind === 'team_select' ? (
                    <Users className="mt-0.5 h-5 w-5 shrink-0 text-indigo-600" />
                  ) : scanResult.kind === 'duplicate' ? (
                    <AlertTriangle className="mt-0.5 h-5 w-5 shrink-0 text-amber-600" />
                  ) : scanResult.kind === 'revoked' || scanResult.kind === 'wrong_event' ? (
                    <ShieldAlert className="mt-0.5 h-5 w-5 shrink-0 text-red-600" />
                  ) : (
                    <XCircle className="mt-0.5 h-5 w-5 shrink-0 text-red-600" />
                  )}

                  <div className="min-w-0 flex-1">
                    <p className="text-sm font-bold">{scanResult.title}</p>
                    <p className="mt-0.5 text-xs opacity-90">
                      {scanResult.message}
                    </p>
                    {scanResult.data?.checkedInAt && (
                      <p className="mt-1.5 inline-flex items-center gap-1 text-[11px] font-medium opacity-80">
                        <Clock className="h-3 w-3" />
                        {new Date(scanResult.data.checkedInAt).toLocaleString()} • By{' '}
                        {scanResult.data.markedBy?.name || user?.name}
                      </p>
                    )}
                  </div>
                </div>

                {/* Team & Participant Roster (shows Present and Absent team members separately) */}
                {scanResult.data && (
                  <div className="space-y-3 rounded-2xl border border-slate-200 bg-slate-50/70 p-4">
                    <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-200 pb-2.5">
                      <div>
                        <code className="font-mono text-xs font-bold text-indigo-700">
                          {scanResult.data.pass?.passCode} •{' '}
                          {scanResult.data.registrationId}
                        </code>
                        <p className="text-sm font-bold text-slate-900">
                          {scanResult.data.teamName ||
                            scanResult.data.participants?.[0]?.name}
                        </p>
                      </div>
                      <span className="rounded-full bg-white px-2.5 py-1 text-xs font-bold text-indigo-700 capitalize ring-1 ring-indigo-200">
                        Pass: {scanResult.data.pass?.status} (
                        {scanResult.data.pass?.checkedInCount || 0}/
                        {scanResult.data.pass?.totalParticipants || 1})
                      </span>
                    </div>

                    {/* Absent / Arriving Members */}
                    {Array.isArray(scanResult.data.absentMembers) &&
                      scanResult.data.absentMembers.length > 0 && (
                        <div className="space-y-2">
                          <p className="flex items-center gap-1.5 text-[11px] font-bold tracking-wider text-amber-700 uppercase">
                            <AlertCircle className="h-3.5 w-3.5" />
                            Not Checked In / Absent (
                            {scanResult.data.absentMembers.length})
                          </p>
                          {scanResult.data.absentMembers.map((member) => (
                            <div
                              key={member.email}
                              className="flex items-center justify-between gap-2 rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs"
                            >
                              <div className="min-w-0">
                                <p className="truncate font-semibold text-slate-900">
                                  {member.name}
                                  {member.isLeader && (
                                    <span className="ml-1.5 rounded bg-indigo-50 px-1.5 py-0.5 text-[10px] font-bold text-indigo-700">
                                      Leader
                                    </span>
                                  )}
                                </p>
                                <p className="truncate text-[11px] text-slate-500">
                                  {member.usn ? `${member.usn} • ` : ''}
                                  {member.email}
                                </p>
                              </div>
                              <button
                                type="button"
                                disabled={scanning}
                                onClick={() =>
                                  submitTokenScan(activeToken, member.email)
                                }
                                className="inline-flex shrink-0 items-center gap-1 rounded-lg bg-emerald-600 px-3 py-1.5 text-[11px] font-semibold text-white transition hover:bg-emerald-700 disabled:opacity-50"
                              >
                                <UserCheck className="h-3.5 w-3.5" />
                                Check In
                              </button>
                            </div>
                          ))}
                        </div>
                      )}

                    {/* Present / Checked-In Members */}
                    {Array.isArray(scanResult.data.presentMembers) &&
                      scanResult.data.presentMembers.length > 0 && (
                        <div className="space-y-2">
                          <p className="flex items-center gap-1.5 text-[11px] font-bold tracking-wider text-emerald-700 uppercase">
                            <CheckCircle2 className="h-3.5 w-3.5" />
                            Present / Checked In (
                            {scanResult.data.presentMembers.length})
                          </p>
                          {scanResult.data.presentMembers.map((member) => (
                            <div
                              key={member.email}
                              className="flex items-center justify-between gap-2 rounded-xl border border-emerald-200 bg-emerald-50/50 px-3 py-2 text-xs"
                            >
                              <div className="min-w-0">
                                <p className="truncate font-semibold text-slate-900">
                                  {member.name}
                                  {member.isLeader && (
                                    <span className="ml-1.5 rounded bg-indigo-50 px-1.5 py-0.5 text-[10px] font-bold text-indigo-700">
                                      Leader
                                    </span>
                                  )}
                                </p>
                                <p className="truncate text-[11px] text-slate-500">
                                  {member.usn ? `${member.usn} • ` : ''}
                                  {member.email}
                                </p>
                              </div>
                              <span className="inline-flex shrink-0 items-center gap-1 rounded-full bg-emerald-100 px-2.5 py-0.5 text-[11px] font-semibold text-emerald-800">
                                <CheckCircle2 className="h-3 w-3" />
                                Present
                              </span>
                            </div>
                          ))}
                        </div>
                      )}
                  </div>
                )}
              </div>
            )}
          </div>

          {/* Recent Session Scan Feed */}
          {scanHistory.length > 0 && (
            <div className="rounded-2xl border border-slate-200/90 bg-white p-5 shadow-xs">
              <h3 className="mb-3 text-xs font-bold tracking-wider text-slate-500 uppercase">
                Recent Scan Activity
              </h3>
              <div className="divide-y divide-slate-100">
                {scanHistory.map((item) => (
                  <div
                    key={item.id}
                    className="flex items-center justify-between gap-2 py-2 text-xs"
                  >
                    <div className="min-w-0">
                      <p className="truncate font-semibold text-slate-900">
                        {item.title}
                      </p>
                      <p className="truncate text-[11px] text-slate-500">
                        {item.detail}
                      </p>
                    </div>
                    <span className="shrink-0 font-mono text-[10px] text-slate-400">
                      {item.timestamp}
                    </span>
                  </div>
                ))}
              </div>
            </div>
          )}
        </section>
      </div>
    </div>
  );
}
