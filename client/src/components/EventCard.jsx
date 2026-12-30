import { Link } from 'react-router-dom';
import { Calendar, MapPin, Clock, Users, CheckCircle2, ArrowRight } from 'lucide-react';
import { formatDate, formatDateRange, isDeadlinePassed } from '../utils/format';

export default function EventCard({ event, onRegisterClick }) {
  const closed = event.status !== 'open' || isDeadlinePassed(event.registration_deadline);
  const registered = Boolean(event.is_registered);

  return (
    <article className="card flex h-full flex-col p-6 transition hover:border-slate-300">
      <div className="mb-4 flex items-start justify-between gap-3">
        <div className="flex flex-wrap items-center gap-2">
          <span className="inline-flex items-center rounded-md border border-slate-200 bg-slate-50 px-2.5 py-0.5 text-xs font-medium text-slate-700">
            {event.theme}
          </span>
          <span className="inline-flex items-center rounded-md border border-blue-100 bg-blue-50 px-2.5 py-0.5 text-xs font-medium text-blue-700">
            {event.mode}
          </span>
        </div>

        {registered ? (
          <span className="inline-flex shrink-0 items-center gap-1 rounded-full border border-emerald-200 bg-emerald-50 px-2.5 py-0.5 text-xs font-medium text-emerald-700">
            <CheckCircle2 className="h-3.5 w-3.5" />
            Registered
          </span>
        ) : closed ? (
          <span className="inline-flex shrink-0 items-center rounded-full border border-slate-200 bg-slate-100 px-2.5 py-0.5 text-xs font-medium text-slate-500">
            Closed
          </span>
        ) : (
          <span className="inline-flex shrink-0 items-center rounded-full border border-blue-200 bg-blue-50 px-2.5 py-0.5 text-xs font-medium text-blue-700">
            Open
          </span>
        )}
      </div>

      <h3 className="text-lg font-semibold tracking-tight text-slate-900">
        <Link to={`/events/${event.slug}`} className="transition hover:text-blue-700">
          {event.title}
        </Link>
      </h3>

      <p className="mt-2 line-clamp-3 flex-1 text-sm leading-relaxed text-slate-600">
        {event.description}
      </p>

      <dl className="mt-5 space-y-2 border-t border-slate-100 pt-4 text-xs text-slate-600">
        <div className="flex items-center gap-2">
          <Calendar className="h-3.5 w-3.5 shrink-0 text-slate-400" />
          <span>{formatDateRange(event.event_date, event.end_date)}</span>
        </div>
        <div className="flex items-center gap-2">
          <MapPin className="h-3.5 w-3.5 shrink-0 text-slate-400" />
          <span className="truncate">{event.location}</span>
        </div>
        <div className="flex items-center gap-2">
          <Clock className="h-3.5 w-3.5 shrink-0 text-slate-400" />
          <span>Deadline: {formatDate(event.registration_deadline)}</span>
        </div>
        <div className="flex items-center justify-between pt-0.5">
          <span className="flex items-center gap-2">
            <Users className="h-3.5 w-3.5 shrink-0 text-slate-400" />
            Max {event.max_team_size} / team
            {typeof event.registration_count === 'number' && (
              <span className="text-slate-400">· {event.registration_count} registered</span>
            )}
          </span>
          {event.prize_pool && (
            <span className="font-semibold text-slate-900">{event.prize_pool}</span>
          )}
        </div>
      </dl>

      <div className="mt-5 flex items-center gap-2.5">
        {registered ? (
          <Link to="/dashboard" className="btn-secondary flex-1">
            Manage in Dashboard
          </Link>
        ) : onRegisterClick && !closed ? (
          <button
            type="button"
            onClick={() => onRegisterClick(event)}
            className="btn-primary flex-1"
          >
            Register
          </button>
        ) : (
          <Link
            to={`/events/${event.slug}`}
            className={closed ? 'btn-secondary flex-1' : 'btn-primary flex-1'}
          >
            {closed ? 'View Details' : 'Register'}
          </Link>
        )}
        <Link
          to={`/events/${event.slug}`}
          className="btn-secondary px-3"
          aria-label={`View details for ${event.title}`}
        >
          <ArrowRight className="h-4 w-4" />
        </Link>
      </div>
    </article>
  );
}
