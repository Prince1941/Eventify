import {
  Building2,
  Calendar,
  CheckCircle2,
  Clock,
  ExternalLink,
  MapPin,
  Pencil,
  Users,
} from 'lucide-react';
import { Link } from 'react-router-dom';
import Button from './ui/Button';
import Modal from './ui/Modal';

export default function EventDetailsModal({
  event,
  isOpen,
  onClose,
  isRegistered = false,
  onRegisterToggle,
  onEdit,
}) {
  if (!event) return null;

  const modalOpen = isOpen !== undefined ? isOpen : Boolean(event);
  const capacity = Math.max(1, Number(event.capacity) || 1);
  const registered = Number(event.registeredCount) || 0;
  const availableSeats = Math.max(0, capacity - registered);
  const fillPercent = Math.min(100, Math.round((registered / capacity) * 100));
  const isFull = availableSeats === 0 && !isRegistered;

  return (
    <Modal
      isOpen={modalOpen}
      onClose={onClose}
      title={event.title}
      subtitle={`${event.category} • Organized by ${event.organizer}`}
      size="lg"
    >
      <div className="space-y-5">
        <div className="relative aspect-video w-full overflow-hidden rounded-xl bg-slate-100">
          <img
            src={event.image}
            alt={event.title}
            className="h-full w-full object-cover"
          />
          {isRegistered && (
            <span className="absolute top-3 right-3 inline-flex items-center gap-1.5 rounded-full bg-emerald-500 px-3 py-1 text-xs font-semibold text-white shadow-sm">
              <CheckCircle2 className="h-3.5 w-3.5" />
              You are registered
            </span>
          )}
        </div>

        <div className="grid grid-cols-1 gap-3 rounded-xl border border-slate-200/80 bg-slate-50/70 p-4 sm:grid-cols-2">
          <div className="flex items-center gap-2.5 text-sm text-slate-700">
            <Calendar className="h-4 w-4 text-indigo-600" />
            <span>
              <strong className="font-semibold text-slate-900">Date:</strong>{' '}
              {event.date}
            </span>
          </div>
          <div className="flex items-center gap-2.5 text-sm text-slate-700">
            <Clock className="h-4 w-4 text-indigo-600" />
            <span>
              <strong className="font-semibold text-slate-900">Time:</strong>{' '}
              {event.time}
            </span>
          </div>
          <div className="flex items-center gap-2.5 text-sm text-slate-700">
            <MapPin className="h-4 w-4 text-indigo-600" />
            <span>
              <strong className="font-semibold text-slate-900">Venue:</strong>{' '}
              {event.venue}
            </span>
          </div>
          <div className="flex items-center gap-2.5 text-sm text-slate-700">
            <Building2 className="h-4 w-4 text-indigo-600" />
            <span>
              <strong className="font-semibold text-slate-900">Host:</strong>{' '}
              {event.organizer}
            </span>
          </div>
        </div>

        <div>
          <h3 className="text-sm font-semibold text-slate-900">
            About This Event
          </h3>
          <p className="mt-1.5 text-sm leading-relaxed text-slate-600">
            {event.description}
          </p>
        </div>

        <div className="rounded-xl border border-slate-200/80 p-4">
          <div className="mb-2 flex items-center justify-between text-xs">
            <span className="inline-flex items-center gap-1.5 font-semibold text-slate-700">
              <Users className="h-4 w-4 text-indigo-600" />
              {registered} of {capacity} seats registered
            </span>
            <span className="font-semibold text-indigo-700">
              {availableSeats} available
            </span>
          </div>
          <div className="h-2 w-full overflow-hidden rounded-full bg-slate-100">
            <div
              className="h-full rounded-full bg-gradient-to-r from-indigo-600 to-violet-600 transition-all duration-300"
              style={{ width: `${fillPercent}%` }}
            />
          </div>
        </div>

        <div className="flex flex-col-reverse justify-between gap-2.5 border-t border-slate-100 pt-4 sm:flex-row sm:items-center">
          <Link
            to={`/events/${event.id}`}
            onClick={onClose}
            className="inline-flex items-center justify-center gap-1.5 text-xs font-semibold text-indigo-600 hover:text-indigo-700 hover:underline"
          >
            Open full event page
            <ExternalLink className="h-3.5 w-3.5" />
          </Link>

          <div className="flex flex-col-reverse gap-2.5 sm:flex-row">
            <Button variant="outline" onClick={onClose}>
              Close
            </Button>

            {onEdit && (
              <Button
                variant="primary"
                onClick={() => {
                  onClose();
                  onEdit(event);
                }}
              >
                <Pencil className="h-4 w-4" />
                Edit Event
              </Button>
            )}

            {onRegisterToggle && (
              <Button
                variant={isRegistered ? 'dangerOutline' : 'primary'}
                disabled={isFull}
                onClick={() => {
                  onRegisterToggle(event.id);
                  onClose();
                }}
              >
                {isRegistered
                  ? 'Cancel Registration'
                  : isFull
                    ? 'Event Full'
                    : 'Confirm Registration'}
              </Button>
            )}
          </div>
        </div>
      </div>
    </Modal>
  );
}
