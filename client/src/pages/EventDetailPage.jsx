import { useEffect, useState, useCallback } from 'react';
import { Link, useParams, useNavigate } from 'react-router-dom';
import {
  ArrowLeft,
  Calendar,
  MapPin,
  Clock,
  Users,
  Trophy,
  CheckCircle2,
} from 'lucide-react';
import { apiRequest } from '../api/client';
import { useAuth } from '../context/AuthContext';
import { formatDate, formatDateRange, isDeadlinePassed } from '../utils/format';
import Alert from '../components/Alert';

export default function EventDetailPage() {
  const { slug } = useParams();
  const { user, isAuthenticated } = useAuth();
  const navigate = useNavigate();

  const [event, setEvent] = useState(null);
  const [registration, setRegistration] = useState(null);
  const [team, setTeam] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [formError, setFormError] = useState('');
  const [success, setSuccess] = useState('');
  const [submitting, setSubmitting] = useState(false);

  const [form, setForm] = useState({
    participant_name: '',
    participant_email: '',
    organization: '',
    track: '',
    experience_level: 'Intermediate',
    notes: '',
  });

  const loadEvent = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const data = await apiRequest(`/api/events/${slug}`);
      setEvent(data.event);
      setRegistration(data.registration);
      setTeam(data.team);
      setForm((prev) => ({
        ...prev,
        participant_name: user?.full_name || prev.participant_name,
        participant_email: user?.email || prev.participant_email,
        organization: user?.organization || prev.organization,
        track: prev.track || data.event.theme || 'General',
      }));
    } catch (err) {
      setError(err.message || 'Hackathon not found.');
    } finally {
      setLoading(false);
    }
  }, [slug, user]);

  useEffect(() => {
    loadEvent();
  }, [loadEvent]);

  const handleRegister = async (e) => {
    e.preventDefault();
    if (!isAuthenticated) {
      navigate('/login', { state: { from: `/events/${slug}` } });
      return;
    }
    setFormError('');
    setSuccess('');
    setSubmitting(true);
    try {
      const data = await apiRequest('/api/registrations', {
        method: 'POST',
        body: JSON.stringify({
          event_id: event.id,
          ...form,
        }),
      });
      setSuccess(data.message || 'You are registered!');
      await loadEvent();
    } catch (err) {
      setFormError(err.message || 'Registration failed.');
    } finally {
      setSubmitting(false);
    }
  };

  if (loading) {
    return (
      <div className="mx-auto max-w-6xl px-4 py-16 sm:px-6">
        <div className="card h-96 animate-pulse bg-slate-50" />
      </div>
    );
  }

  if (error || !event) {
    return (
      <div className="mx-auto max-w-3xl px-4 py-16 sm:px-6">
        <Alert type="error" message={error || 'Event not found.'} />
        <Link to="/events" className="btn-secondary mt-6">
          <ArrowLeft className="h-4 w-4" />
          Back to Hackathons
        </Link>
      </div>
    );
  }

  const closed = event.status !== 'open' || isDeadlinePassed(event.registration_deadline);

  return (
    <div className="mx-auto max-w-6xl px-4 py-10 sm:px-6">
      <Link
        to="/events"
        className="mb-6 inline-flex items-center gap-1.5 text-sm font-medium text-slate-500 transition hover:text-slate-900"
      >
        <ArrowLeft className="h-4 w-4" />
        Back to Hackathons
      </Link>

      <div className="grid gap-8 lg:grid-cols-3">
        {/* Left: Event Details */}
        <div className="lg:col-span-2">
          <div className="card p-6 sm:p-8">
            <div className="flex flex-wrap items-center gap-2">
              <span className="rounded-md border border-slate-200 bg-slate-50 px-2.5 py-1 text-xs font-medium text-slate-700">
                {event.theme}
              </span>
              <span className="rounded-md border border-blue-100 bg-blue-50 px-2.5 py-1 text-xs font-medium text-blue-700">
                {event.mode}
              </span>
              {registration ? (
                <span className="inline-flex items-center gap-1 rounded-full border border-emerald-200 bg-emerald-50 px-2.5 py-1 text-xs font-medium text-emerald-700">
                  <CheckCircle2 className="h-3.5 w-3.5" />
                  Registered
                </span>
              ) : closed ? (
                <span className="rounded-full border border-slate-200 bg-slate-100 px-2.5 py-1 text-xs font-medium text-slate-500">
                  Registration Closed
                </span>
              ) : (
                <span className="rounded-full border border-blue-200 bg-blue-50 px-2.5 py-1 text-xs font-medium text-blue-700">
                  Open for Registration
                </span>
              )}
            </div>

            <h1 className="mt-4 text-3xl font-bold tracking-tight text-slate-900">
              {event.title}
            </h1>
            <p className="mt-4 text-base leading-relaxed text-slate-600">{event.description}</p>

            <div className="mt-8 grid gap-4 border-t border-slate-100 pt-6 sm:grid-cols-2">
              <div className="flex items-start gap-3">
                <Calendar className="mt-0.5 h-5 w-5 text-slate-400" />
                <div>
                  <p className="text-xs font-medium uppercase tracking-wider text-slate-400">
                    Event Dates
                  </p>
                  <p className="mt-0.5 text-sm font-medium text-slate-900">
                    {formatDateRange(event.event_date, event.end_date)}
                  </p>
                </div>
              </div>

              <div className="flex items-start gap-3">
                <MapPin className="mt-0.5 h-5 w-5 text-slate-400" />
                <div>
                  <p className="text-xs font-medium uppercase tracking-wider text-slate-400">
                    Location
                  </p>
                  <p className="mt-0.5 text-sm font-medium text-slate-900">{event.location}</p>
                </div>
              </div>

              <div className="flex items-start gap-3">
                <Clock className="mt-0.5 h-5 w-5 text-slate-400" />
                <div>
                  <p className="text-xs font-medium uppercase tracking-wider text-slate-400">
                    Registration Deadline
                  </p>
                  <p className="mt-0.5 text-sm font-medium text-slate-900">
                    {formatDate(event.registration_deadline)}
                  </p>
                </div>
              </div>

              <div className="flex items-start gap-3">
                <Users className="mt-0.5 h-5 w-5 text-slate-400" />
                <div>
                  <p className="text-xs font-medium uppercase tracking-wider text-slate-400">
                    Team Size & Participation
                  </p>
                  <p className="mt-0.5 text-sm font-medium text-slate-900">
                    Up to {event.max_team_size} members · {event.registration_count || 0} registered
                  </p>
                </div>
              </div>

              {event.prize_pool && (
                <div className="flex items-start gap-3">
                  <Trophy className="mt-0.5 h-5 w-5 text-slate-400" />
                  <div>
                    <p className="text-xs font-medium uppercase tracking-wider text-slate-400">
                      Prize Pool
                    </p>
                    <p className="mt-0.5 text-sm font-semibold text-slate-900">
                      {event.prize_pool}
                    </p>
                  </div>
                </div>
              )}
            </div>
          </div>
        </div>

        {/* Right: Registration Form Card */}
        <div>
          <div className="card sticky top-24 p-6">
            <h2 className="text-lg font-semibold text-slate-900">Event Registration</h2>

            <Alert type="success" message={success} className="mt-4" />
            <Alert type="error" message={formError} className="mt-4" />

            {registration ? (
              <div className="mt-4 space-y-4">
                <div className="rounded-lg border border-emerald-200 bg-emerald-50 p-4">
                  <div className="flex items-center gap-2 text-sm font-semibold text-emerald-800">
                    <CheckCircle2 className="h-4 w-4" />
                    You are registered
                  </div>
                  <p className="mt-1 text-xs leading-relaxed text-emerald-700">
                    Registered as <span className="font-medium">{registration.participant_name}</span>{' '}
                    ({registration.track}). Duplicate registrations are blocked automatically.
                  </p>
                </div>

                {team ? (
                  <div className="rounded-lg border border-slate-200 bg-slate-50 p-4 text-sm">
                    <p className="text-xs font-medium uppercase tracking-wider text-slate-500">
                      Your Team
                    </p>
                    <p className="mt-1 font-semibold text-slate-900">{team.name}</p>
                    <p className="mt-0.5 font-mono text-xs text-slate-600">
                      Code: {team.team_code}
                    </p>
                  </div>
                ) : (
                  <p className="text-xs text-slate-500">
                    Head to your dashboard to create a team or join one with an invite code.
                  </p>
                )}

                <Link to="/dashboard" className="btn-primary w-full">
                  Open Dashboard
                </Link>
              </div>
            ) : closed ? (
              <div className="mt-4 rounded-lg border border-slate-200 bg-slate-50 p-4 text-sm text-slate-600">
                Registration for this hackathon is closed.
              </div>
            ) : !isAuthenticated ? (
              <div className="mt-4 space-y-4">
                <p className="text-sm leading-relaxed text-slate-600">
                  Log in or create an EventX account to register for{' '}
                  <span className="font-medium text-slate-900">{event.title}</span>.
                </p>
                <div className="flex flex-col gap-2">
                  <Link
                    to="/login"
                    state={{ from: `/events/${event.slug}` }}
                    className="btn-primary w-full"
                  >
                    Log in to Register
                  </Link>
                  <Link
                    to="/signup"
                    state={{ from: `/events/${event.slug}` }}
                    className="btn-secondary w-full"
                  >
                    Create Account
                  </Link>
                </div>
              </div>
            ) : (
              <form onSubmit={handleRegister} className="mt-4 space-y-3.5">
                <div>
                  <label className="label-text" htmlFor="detail-name">
                    Full name *
                  </label>
                  <input
                    id="detail-name"
                    type="text"
                    required
                    className="input-field"
                    value={form.participant_name}
                    onChange={(e) => setForm({ ...form, participant_name: e.target.value })}
                  />
                </div>

                <div>
                  <label className="label-text" htmlFor="detail-email">
                    Email *
                  </label>
                  <input
                    id="detail-email"
                    type="email"
                    required
                    className="input-field"
                    value={form.participant_email}
                    onChange={(e) => setForm({ ...form, participant_email: e.target.value })}
                  />
                </div>

                <div>
                  <label className="label-text" htmlFor="detail-org">
                    College / Organization
                  </label>
                  <input
                    id="detail-org"
                    type="text"
                    className="input-field"
                    value={form.organization}
                    onChange={(e) => setForm({ ...form, organization: e.target.value })}
                  />
                </div>

                <div>
                  <label className="label-text" htmlFor="detail-track">
                    Track
                  </label>
                  <input
                    id="detail-track"
                    type="text"
                    className="input-field"
                    value={form.track}
                    onChange={(e) => setForm({ ...form, track: e.target.value })}
                  />
                </div>

                <div>
                  <label className="label-text" htmlFor="detail-exp">
                    Experience level
                  </label>
                  <select
                    id="detail-exp"
                    className="input-field"
                    value={form.experience_level}
                    onChange={(e) => setForm({ ...form, experience_level: e.target.value })}
                  >
                    <option value="Beginner">Beginner</option>
                    <option value="Intermediate">Intermediate</option>
                    <option value="Advanced">Advanced</option>
                  </select>
                </div>

                <div>
                  <label className="label-text" htmlFor="detail-notes">
                    Notes (optional)
                  </label>
                  <textarea
                    id="detail-notes"
                    rows={2}
                    className="input-field resize-none"
                    value={form.notes}
                    onChange={(e) => setForm({ ...form, notes: e.target.value })}
                    placeholder="Skills or team preferences"
                  />
                </div>

                <button type="submit" disabled={submitting} className="btn-primary w-full">
                  {submitting ? 'Registering...' : 'Register Now'}
                </button>
              </form>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
