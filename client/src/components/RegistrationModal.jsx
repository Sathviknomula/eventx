import { useState, useEffect } from 'react';
import { X, Calendar, MapPin } from 'lucide-react';
import { apiRequest } from '../api/client';
import { useAuth } from '../context/AuthContext';
import { formatDate, formatDateRange } from '../utils/format';
import Alert from './Alert';

export default function RegistrationModal({ event, isOpen, onClose, onSuccess }) {
  const { user } = useAuth();
  const [form, setForm] = useState({
    participant_name: '',
    participant_email: '',
    organization: '',
    track: '',
    experience_level: 'Intermediate',
    notes: '',
  });
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    if (isOpen && event) {
      setForm({
        participant_name: user?.full_name || '',
        participant_email: user?.email || '',
        organization: user?.organization || '',
        track: event.theme || 'General',
        experience_level: 'Intermediate',
        notes: '',
      });
      setError('');
    }
  }, [isOpen, event, user]);

  if (!isOpen || !event) return null;

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');
    setSubmitting(true);
    try {
      const data = await apiRequest('/api/registrations', {
        method: 'POST',
        body: JSON.stringify({
          event_id: event.id,
          ...form,
        }),
      });
      onSuccess?.(data);
      onClose?.();
    } catch (err) {
      setError(err.message || 'Unable to complete registration.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/40 p-4 backdrop-blur-sm"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose?.();
      }}
    >
      <div className="card relative max-h-[90vh] w-full max-w-lg overflow-y-auto p-6">
        <button
          type="button"
          onClick={onClose}
          className="absolute right-4 top-4 rounded-lg p-1.5 text-slate-400 transition hover:bg-slate-100 hover:text-slate-700"
          aria-label="Close registration modal"
        >
          <X className="h-5 w-5" />
        </button>

        <div className="pr-8">
          <p className="text-xs font-semibold uppercase tracking-wider text-blue-600">
            Hackathon Registration
          </p>
          <h2 className="mt-1 text-xl font-semibold text-slate-900">{event.title}</h2>
          <div className="mt-2 flex flex-wrap gap-x-4 gap-y-1 text-xs text-slate-500">
            <span className="inline-flex items-center gap-1">
              <Calendar className="h-3.5 w-3.5" />
              {formatDateRange(event.event_date, event.end_date)}
            </span>
            <span className="inline-flex items-center gap-1">
              <MapPin className="h-3.5 w-3.5" />
              {event.location}
            </span>
            <span>Deadline: {formatDate(event.registration_deadline)}</span>
          </div>
        </div>

        <form onSubmit={handleSubmit} className="mt-6 space-y-4">
          <Alert type="error" message={error} onClose={() => setError('')} />

          <div className="grid gap-4 sm:grid-cols-2">
            <div>
              <label className="label-text" htmlFor="reg-name">
                Full name *
              </label>
              <input
                id="reg-name"
                type="text"
                required
                className="input-field"
                value={form.participant_name}
                onChange={(e) => setForm({ ...form, participant_name: e.target.value })}
                placeholder="Jane Doe"
              />
            </div>

            <div>
              <label className="label-text" htmlFor="reg-email">
                Email address *
              </label>
              <input
                id="reg-email"
                type="email"
                required
                className="input-field"
                value={form.participant_email}
                onChange={(e) => setForm({ ...form, participant_email: e.target.value })}
                placeholder="jane@example.com"
              />
            </div>
          </div>

          <div className="grid gap-4 sm:grid-cols-2">
            <div>
              <label className="label-text" htmlFor="reg-org">
                College / Organization
              </label>
              <input
                id="reg-org"
                type="text"
                className="input-field"
                value={form.organization}
                onChange={(e) => setForm({ ...form, organization: e.target.value })}
                placeholder="State University / Company"
              />
            </div>

            <div>
              <label className="label-text" htmlFor="reg-exp">
                Experience level
              </label>
              <select
                id="reg-exp"
                className="input-field"
                value={form.experience_level}
                onChange={(e) => setForm({ ...form, experience_level: e.target.value })}
              >
                <option value="Beginner">Beginner</option>
                <option value="Intermediate">Intermediate</option>
                <option value="Advanced">Advanced</option>
              </select>
            </div>
          </div>

          <div>
            <label className="label-text" htmlFor="reg-track">
              Preferred track
            </label>
            <input
              id="reg-track"
              type="text"
              className="input-field"
              value={form.track}
              onChange={(e) => setForm({ ...form, track: e.target.value })}
              placeholder="e.g., AI & ML, Web, Cloud"
            />
          </div>

          <div>
            <label className="label-text" htmlFor="reg-notes">
              Notes or project idea (optional)
            </label>
            <textarea
              id="reg-notes"
              rows={3}
              className="input-field resize-none"
              value={form.notes}
              onChange={(e) => setForm({ ...form, notes: e.target.value })}
              placeholder="Share your skills, role preference, or what you hope to build..."
            />
          </div>

          <div className="flex items-center justify-end gap-3 border-t border-slate-100 pt-4">
            <button type="button" onClick={onClose} className="btn-secondary">
              Cancel
            </button>
            <button type="submit" disabled={submitting} className="btn-primary">
              {submitting ? 'Submitting...' : 'Confirm Registration'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
