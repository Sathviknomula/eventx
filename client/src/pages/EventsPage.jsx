import { useEffect, useState, useCallback, useMemo } from 'react';
import { useNavigate } from 'react-router-dom';
import { Search } from 'lucide-react';
import { apiRequest } from '../api/client';
import { useAuth } from '../context/AuthContext';
import EventCard from '../components/EventCard';
import RegistrationModal from '../components/RegistrationModal';
import Alert from '../components/Alert';

export default function EventsPage() {
  const { isAuthenticated } = useAuth();
  const navigate = useNavigate();
  const [events, setEvents] = useState([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [themeFilter, setThemeFilter] = useState('all');
  const [modeFilter, setModeFilter] = useState('all');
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

  const themes = useMemo(() => {
    const set = new Set(events.map((e) => e.theme).filter(Boolean));
    return ['all', ...Array.from(set)];
  }, [events]);

  const filtered = useMemo(() => {
    return events.filter((ev) => {
      if (themeFilter !== 'all' && ev.theme !== themeFilter) return false;
      if (modeFilter !== 'all' && ev.mode !== modeFilter) return false;
      if (search.trim()) {
        const q = search.trim().toLowerCase();
        const hay = `${ev.title} ${ev.description} ${ev.location} ${ev.theme}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [events, search, themeFilter, modeFilter]);

  const handleRegisterClick = (event) => {
    if (!isAuthenticated) {
      navigate('/login', { state: { from: `/events/${event.slug}` } });
      return;
    }
    setSelectedEvent(event);
  };

  return (
    <div className="mx-auto max-w-6xl px-4 py-12 sm:px-6">
      <div className="mb-8">
        <h1 className="text-3xl font-semibold tracking-tight text-slate-900">Hackathons</h1>
        <p className="mt-1.5 text-sm text-slate-600">
          Filter upcoming events by theme, format, or keyword and register your spot.
        </p>
      </div>

      {/* Filters */}
      <div className="card mb-8 p-4">
        <div className="grid gap-3 sm:grid-cols-3">
          <div className="relative">
            <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
            <input
              type="text"
              className="input-field pl-9"
              placeholder="Search by title, location, or theme..."
              value={search}
              onChange={(e) => setSearch(e.target.value)}
            />
          </div>

          <select
            className="input-field"
            value={themeFilter}
            onChange={(e) => setThemeFilter(e.target.value)}
            aria-label="Filter by theme"
          >
            {themes.map((theme) => (
              <option key={theme} value={theme}>
                {theme === 'all' ? 'All Themes' : theme}
              </option>
            ))}
          </select>

          <select
            className="input-field"
            value={modeFilter}
            onChange={(e) => setModeFilter(e.target.value)}
            aria-label="Filter by format"
          >
            <option value="all">All Formats</option>
            <option value="Online">Online</option>
            <option value="In-Person">In-Person</option>
            <option value="Hybrid">Hybrid</option>
          </select>
        </div>
      </div>

      <Alert type="success" message={notice} onClose={() => setNotice('')} className="mb-6" />
      <Alert type="error" message={error} onClose={() => setError('')} className="mb-6" />

      {loading ? (
        <div className="grid gap-6 md:grid-cols-2 lg:grid-cols-3">
          {[1, 2, 3, 4, 5, 6].map((i) => (
            <div key={i} className="card h-72 animate-pulse bg-slate-50 p-6" />
          ))}
        </div>
      ) : filtered.length === 0 ? (
        <div className="card p-12 text-center">
          <p className="text-sm font-medium text-slate-900">No hackathons match your filters.</p>
          <p className="mt-1 text-sm text-slate-500">Try clearing your search or selecting another theme.</p>
          <button
            type="button"
            className="btn-secondary mt-4"
            onClick={() => {
              setSearch('');
              setThemeFilter('all');
              setModeFilter('all');
            }}
          >
            Reset Filters
          </button>
        </div>
      ) : (
        <div className="grid gap-6 md:grid-cols-2 lg:grid-cols-3">
          {filtered.map((event) => (
            <EventCard
              key={event.id}
              event={event}
              onRegisterClick={handleRegisterClick}
            />
          ))}
        </div>
      )}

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
