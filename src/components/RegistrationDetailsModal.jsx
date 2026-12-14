import {
  Calendar,
  CheckCircle2,
  Clock,
  Hash,
  Mail,
  Tag,
  Trash2,
  User,
} from 'lucide-react';
import Button from './ui/Button';
import Modal from './ui/Modal';

export default function RegistrationDetailsModal({
  registration,
  isOpen,
  onClose,
  onRequestRemove,
  formatDate,
}) {
  if (!registration) return null;

  return (
    <Modal
      isOpen={isOpen}
      onClose={onClose}
      title="Registration Details"
      subtitle={`Complete record for ${registration.studentName}`}
      size="md"
    >
      <div className="space-y-5">
        <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-slate-200/80 bg-slate-50/80 px-4 py-3">
          <div className="flex items-center gap-2 text-xs text-slate-600">
            <Hash className="h-4 w-4 text-indigo-600" />
            <span className="font-medium">Registration ID:</span>
            <code className="rounded bg-white px-2 py-0.5 font-mono text-xs font-semibold text-slate-900 ring-1 ring-slate-200">
              {registration.id}
            </code>
          </div>

          <span className="inline-flex items-center gap-1 rounded-full bg-emerald-50 px-2.5 py-0.5 text-xs font-semibold text-emerald-700 ring-1 ring-emerald-200">
            <CheckCircle2 className="h-3.5 w-3.5" />
            {registration.status || 'Confirmed'}
          </span>
        </div>

        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
          <div className="rounded-xl border border-slate-200/80 p-3.5">
            <p className="flex items-center gap-1.5 text-[11px] font-semibold tracking-wide text-slate-400 uppercase">
              <User className="h-3.5 w-3.5 text-indigo-500" />
              Student Name
            </p>
            <p className="mt-1 text-sm font-semibold text-slate-900">
              {registration.studentName}
            </p>
          </div>

          <div className="rounded-xl border border-slate-200/80 p-3.5">
            <p className="flex items-center gap-1.5 text-[11px] font-semibold tracking-wide text-slate-400 uppercase">
              <Mail className="h-3.5 w-3.5 text-indigo-500" />
              Student Email
            </p>
            <p className="mt-1 truncate text-sm font-semibold text-slate-900">
              {registration.studentEmail}
            </p>
          </div>

          <div className="rounded-xl border border-slate-200/80 p-3.5 sm:col-span-2">
            <p className="flex items-center gap-1.5 text-[11px] font-semibold tracking-wide text-slate-400 uppercase">
              <Calendar className="h-3.5 w-3.5 text-indigo-500" />
              Event Name
            </p>
            <p className="mt-1 text-sm font-semibold text-slate-900">
              {registration.eventTitle}
            </p>
          </div>

          <div className="rounded-xl border border-slate-200/80 p-3.5">
            <p className="flex items-center gap-1.5 text-[11px] font-semibold tracking-wide text-slate-400 uppercase">
              <Tag className="h-3.5 w-3.5 text-indigo-500" />
              Event Category
            </p>
            <p className="mt-1 text-sm font-semibold text-slate-900">
              {registration.eventCategory}
            </p>
          </div>

          <div className="rounded-xl border border-slate-200/80 p-3.5">
            <p className="flex items-center gap-1.5 text-[11px] font-semibold tracking-wide text-slate-400 uppercase">
              <Calendar className="h-3.5 w-3.5 text-indigo-500" />
              Event Date
            </p>
            <p className="mt-1 text-sm font-semibold text-slate-900">
              {registration.eventDate}
            </p>
          </div>

          <div className="rounded-xl border border-slate-200/80 p-3.5 sm:col-span-2">
            <p className="flex items-center gap-1.5 text-[11px] font-semibold tracking-wide text-slate-400 uppercase">
              <Clock className="h-3.5 w-3.5 text-indigo-500" />
              Registration Date
            </p>
            <p className="mt-1 text-sm font-semibold text-slate-900">
              {formatDate(registration.registeredAt)}
            </p>
          </div>
        </div>

        <div className="flex flex-col-reverse justify-end gap-2.5 border-t border-slate-100 pt-4 sm:flex-row">
          <Button variant="outline" onClick={onClose}>
            Close
          </Button>
          {onRequestRemove && (
            <Button
              variant="dangerOutline"
              onClick={() => {
                onClose();
                onRequestRemove(registration);
              }}
            >
              <Trash2 className="h-4 w-4" />
              Remove Registration
            </Button>
          )}
        </div>
      </div>
    </Modal>
  );
}
