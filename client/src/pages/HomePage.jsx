import { useEffect, useState, useCallback } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { ArrowRight, CalendarCheck2, ShieldCheck, Users } from 'lucide-react';
import { apiRequest } from '../api/client';
import { useAuth } from '../context/AuthContext';
import EventCard from '../components/EventCard';
import RegistrationModal from '../components/RegistrationModal';
import Alert from '../components/Alert';

export default function HomePage() {
  const { isAuthenticated } = useAuth();
  const navigate = useNavigate();
  const [events, setEvents] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const [selectedEvent, setSelectedEvent] = useState(null);

  const loadEvents = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const data = await apiRequest('/api/events');
      setEvents(data.events || []);
    } catch (err) {
      setError(err.message || 'Unable to load hackathons.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadEvents();
  }, [loadEvents, isAuthenticated]);

  const handleRegisterClick = (event) => {
    if (!isAuthenticated) {
      navigate('/login', { state: { from: `/events/${event.slug}` } });
      return;
    }
    setSelectedEvent(event);
  };

  return (
    <div>
      {/* Hero Section */}
      <section className="border-b border-slate-200 bg-white">
        <div className="mx-auto max-w-6xl px-4 py-16 sm:px-6 sm:py-24">
          <div className="max-w-2xl">
            <span className="inline-flex items-center rounded-full border border-blue-200 bg-blue-50 px-3 py-1 text-xs font-medium text-blue-700">
              EventX Platform
            </span>
            <h1 className="mt-5 text-4xl font-bold tracking-tight text-slate-900 sm:text-5xl">
              Hackathon registration and team management, simplified.
            </h1>
            <p className="mt-4 text-base leading-relaxed text-slate-600 sm:text-lg">
              Discover upcoming hackathons, register in seconds with duplicate-safe accounts,
              create teams with instant invite codes, and manage your participation from one clean
              dashboard.
            </p>
            <div className="mt-8 flex flex-wrap items-center gap-3">
              <a href="#hackathons" className="btn-primary">
                Browse Hackathons
                <ArrowRight className="h-4 w-4" />
              </a>
              {isAuthenticated ? (
                <Link to="/dashboard" className="btn-secondary">
                  Go to Dashboard
                </Link>
              ) : (
                <Link to="/signup" className="btn-secondary">
                  Create Free Account
                </Link>
              )}
            </div>
          </div>

          {/* Feature Highlights */}
          <div className="mt-14 grid gap-4 sm:grid-cols-3">
            <div className="rounded-xl border border-slate-200 bg-slate-50/70 p-5">
              <CalendarCheck2 className="h-5 w-5 text-blue-600" />
              <h2 className="mt-3 text-sm font-semibold text-slate-900">Fast Registration</h2>
              <p className="mt-1 text-xs leading-relaxed text-slate-600">
                Sign up once and register for hackathons with automatic duplicate-entry protection.
              </p>
            </div>
            <div className="rounded-xl border border-slate-200 bg-slate-50/70 p-5">
              <Users className="h-5 w-5 text-blue-600" />
              <h2 className="mt-3 text-sm font-semibold text-slate-900">Team Invite Codes</h2>
              <p className="mt-1 text-xs leading-relaxed text-slate-600">
                Create a team, generate a shareable code, and invite teammates in one step.
              </p>
            </div>
            <div className="rounded-xl border border-slate-200 bg-slate-50/70 p-5">
              <ShieldCheck className="h-5 w-5 text-blue-600" />
              <h2 className="mt-3 text-sm font-semibold text-slate-900">Protected Dashboards</h2>
              <p className="mt-1 text-xs leading-relaxed text-slate-600">
                Authenticated accounts ensure only team leaders can edit or manage their roster.
              </p>
            </div>
          </div>
        </div>
      </section>

      {/* Available Hackathons */}
      <section id="hackathons" className="mx-auto max-w-6xl px-4 py-16 sm:px-6">
        <div className="mb-8 flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
          <div>
            <h2 className="text-2xl font-semibold tracking-tight text-slate-900">
              Available Hackathons
            </h2>
            <p className="mt-1 text-sm text-slate-600">
              Explore upcoming events and register before the deadline.
            </p>
          </div>
          <Link to="/events" className="inline-flex items-center gap-1.5 text-sm font-medium text-blue-600 hover:text-blue-700">
            View all events
            <ArrowRight className="h-4 w-4" />
          </Link>
        </div>

        <Alert type="success" message={notice} onClose={() => setNotice('')} className="mb-6" />
        <Alert type="error" message={error} onClose={() => setError('')} className="mb-6" />

        {loading ? (
          <div className="grid gap-6 md:grid-cols-2 lg:grid-cols-3">
            {[1, 2, 3].map((i) => (
              <div key={i} className="card h-72 animate-pulse bg-slate-50 p-6" />
            ))}
          </div>
        ) : events.length === 0 ? (
          <div className="card p-10 text-center text-sm text-slate-500">
            No hackathons are currently available. Check back soon.
          </div>
        ) : (
          <div className="grid gap-6 md:grid-cols-2 lg:grid-cols-3">
            {events.map((event) => (
              <EventCard
                key={event.id}
                event={event}
                onRegisterClick={handleRegisterClick}
              />
            ))}
          </div>
        )}
      </section>

      <RegistrationModal
        event={selectedEvent}
        isOpen={Boolean(selectedEvent)}
        onClose={() => setSelectedEvent(null)}
        onSuccess={(data) => {
          setNotice(data.message || 'Registration confirmed.');
          loadEvents();
        }}
      />
    </div>
  );
}
