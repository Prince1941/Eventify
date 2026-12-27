import {
  Award,
  Ban,
  Calendar,
  CalendarDays,
  CheckCircle2,
  Loader2,
  Search,
  ShieldCheck,
  XCircle,
} from 'lucide-react';
import { useCallback, useEffect, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { verifyCertificatePublic } from '../services/eventService';

export default function VerifyCertificatePage() {
  const { certificateCode } = useParams();
  const navigate = useNavigate();

  const [inputCode, setInputCode] = useState(certificateCode || '');
  const [loading, setLoading] = useState(Boolean(certificateCode));
  const [result, setResult] = useState(null);
  const [error, setError] = useState('');

  const runVerification = useCallback(async (codeToVerify) => {
    const trimmed = String(codeToVerify || '').trim();
    if (!trimmed) return;
    setLoading(true);
    setError('');
    setResult(null);
    try {
      const data = await verifyCertificatePublic(trimmed);
      setResult(data);
    } catch (err) {
      setError(
        err.message ||
          `Certificate "${trimmed}" could not be verified.`
      );
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    if (certificateCode) {
      const id = setTimeout(() => runVerification(certificateCode), 0);
      return () => clearTimeout(id);
    }
    return undefined;
  }, [certificateCode, runVerification]);

  function handleSearchSubmit(e) {
    e.preventDefault();
    const trimmed = inputCode.trim();
    if (!trimmed) return;
    if (trimmed !== certificateCode) {
      navigate(`/verify-certificate/${encodeURIComponent(trimmed)}`);
    } else {
      runVerification(trimmed);
    }
  }

  return (
    <div className="min-h-screen bg-gradient-to-br from-indigo-50 via-white to-slate-100 px-4 py-10">
      <div className="mx-auto max-w-xl space-y-6">
        <div className="text-center">
          <Link
            to="/"
            className="mx-auto mb-3 inline-flex h-12 w-12 items-center justify-center rounded-2xl bg-indigo-600 text-white shadow-sm"
          >
            <CalendarDays className="h-6 w-6" />
          </Link>
          <h1 className="text-2xl font-bold tracking-tight text-slate-900">
            Eventify Certificate Verification
          </h1>
          <p className="mt-1 text-sm text-slate-600">
            Verify the authenticity and status of an Eventify-issued credential.
          </p>
        </div>

        <form
          onSubmit={handleSearchSubmit}
          className="flex flex-col gap-2.5 rounded-2xl border border-slate-200 bg-white p-4 shadow-sm sm:flex-row"
        >
          <div className="relative flex-1">
            <Search className="pointer-events-none absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2 text-slate-400" />
            <input
              type="text"
              value={inputCode}
              onChange={(e) => setInputCode(e.target.value)}
              placeholder="Enter Certificate ID (e.g. CERT-2026-1042)"
              className="w-full rounded-xl border border-slate-300 py-2.5 pr-3 pl-9 font-mono text-sm uppercase outline-none focus:border-indigo-500 focus:ring-2 focus:ring-indigo-100"
            />
          </div>
          <button
            type="submit"
            disabled={loading || !inputCode.trim()}
            className="inline-flex items-center justify-center gap-1.5 rounded-xl bg-indigo-600 px-5 py-2.5 text-sm font-semibold text-white transition hover:bg-indigo-700 disabled:opacity-50"
          >
            {loading ? (
              <Loader2 className="h-4 w-4 animate-spin" />
            ) : (
              <ShieldCheck className="h-4 w-4" />
            )}
            Verify
          </button>
        </form>

        {loading && (
          <div className="flex items-center justify-center rounded-2xl border border-slate-200 bg-white p-12 text-sm text-slate-500 shadow-xs">
            <Loader2 className="mr-2 h-5 w-5 animate-spin text-indigo-600" />
            Verifying certificate against Eventify registry...
          </div>
        )}

        {!loading && error && (
          <div className="rounded-2xl border border-red-200 bg-white p-8 text-center shadow-sm">
            <XCircle className="mx-auto mb-3 h-10 w-10 text-red-500" />
            <h2 className="text-lg font-bold text-slate-900">
              Certificate Not Verified
            </h2>
            <p className="mt-1.5 text-sm text-red-700">{error}</p>
          </div>
        )}

        {!loading && result && (
          <div className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-md">
            <div
              className={`px-6 py-5 text-white ${
                result.valid
                  ? 'bg-gradient-to-r from-emerald-600 to-teal-600'
                  : 'bg-gradient-to-r from-red-600 to-rose-600'
              }`}
            >
              <div className="flex items-center gap-3">
                {result.valid ? (
                  <CheckCircle2 className="h-8 w-8 shrink-0" />
                ) : (
                  <Ban className="h-8 w-8 shrink-0" />
                )}
                <div>
                  <p className="text-xs font-semibold tracking-wider uppercase opacity-90">
                    Verification Status
                  </p>
                  <h2 className="text-xl font-bold">
                    {result.valid
                      ? 'Valid & Authentic Certificate'
                      : 'Certificate Revoked'}
                  </h2>
                </div>
              </div>
            </div>

            <div className="space-y-4 p-6">
              {!result.valid && result.revokedReason && (
                <div className="rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-xs text-red-800">
                  <strong>Revocation Reason:</strong> {result.revokedReason}
                </div>
              )}

              <div className="grid grid-cols-1 gap-4 text-sm sm:grid-cols-2">
                <div>
                  <p className="text-[11px] font-semibold tracking-wider text-slate-400 uppercase">
                    Certificate ID
                  </p>
                  <p className="mt-0.5 font-mono font-bold text-indigo-700">
                    {result.certificateCode}
                  </p>
                </div>

                <div>
                  <p className="text-[11px] font-semibold tracking-wider text-slate-400 uppercase">
                    Issued To
                  </p>
                  <p className="mt-0.5 font-bold text-slate-900">
                    {result.recipientName}
                  </p>
                </div>

                <div className="sm:col-span-2">
                  <p className="text-[11px] font-semibold tracking-wider text-slate-400 uppercase">
                    Credential Title
                  </p>
                  <p className="mt-0.5 flex items-center gap-1.5 font-semibold text-slate-900">
                    <Award className="h-4 w-4 text-indigo-600" />
                    {result.title}
                  </p>
                </div>

                <div className="sm:col-span-2">
                  <p className="text-[11px] font-semibold tracking-wider text-slate-400 uppercase">
                    Event
                  </p>
                  <p className="mt-0.5 font-semibold text-slate-900">
                    {result.eventTitle}
                  </p>
                  <p className="mt-0.5 flex items-center gap-1.5 text-xs text-slate-500">
                    <Calendar className="h-3.5 w-3.5" />
                    {result.eventDate || 'Campus Event'} • Organized by{' '}
                    {result.organizerName || 'Eventify'}
                  </p>
                </div>

                <div>
                  <p className="text-[11px] font-semibold tracking-wider text-slate-400 uppercase">
                    Institution
                  </p>
                  <p className="mt-0.5 text-xs font-medium text-slate-700">
                    {result.institutionName}
                  </p>
                </div>

                <div>
                  <p className="text-[11px] font-semibold tracking-wider text-slate-400 uppercase">
                    Issue Date
                  </p>
                  <p className="mt-0.5 text-xs font-medium text-slate-700">
                    {result.issuedAt
                      ? new Date(result.issuedAt).toLocaleDateString(
                          undefined,
                          { dateStyle: 'long' }
                        )
                      : '—'}
                  </p>
                </div>
              </div>

              <div className="border-t border-slate-100 pt-3 text-center text-[11px] text-slate-400">
                Privacy-preserving verification: only public credential metadata is displayed.
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
