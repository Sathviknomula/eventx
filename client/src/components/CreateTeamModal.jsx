import { useState, useEffect } from 'react';
import { X } from 'lucide-react';
import { apiRequest } from '../api/client';
import Alert from './Alert';

export default function CreateTeamModal({
  isOpen,
  onClose,
  eligibleEvents = [],
  defaultEventId = '',
  onSuccess,
}) {
  const [eventId, setEventId] = useState('');
  const [name, setName] = useState('');
  const [description, setDescription] = useState('');
  const [maxMembers, setMaxMembers] = useState(4);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    if (isOpen) {
      const initialEvent =
        eligibleEvents.find((e) => e.id === defaultEventId) || eligibleEvents[0] || null;
      setEventId(initialEvent ? initialEvent.id : '');
      setMaxMembers(initialEvent ? initialEvent.max_team_size : 4);
      setName('');
      setDescription('');
      setError('');
    }
  }, [isOpen, defaultEventId, eligibleEvents]);

  if (!isOpen) return null;

  const selectedEvent = eligibleEvents.find((e) => e.id === eventId) || null;
  const maxAllowed = selectedEvent ? selectedEvent.max_team_size : 4;

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');
    setSubmitting(true);
    try {
      const data = await apiRequest('/api/teams', {
        method: 'POST',
        body: JSON.stringify({
          event_id: eventId,
          name,
          description,
          max_members: Number(maxMembers),
        }),
      });
      onSuccess?.(data);
      onClose?.();
    } catch (err) {
      setError(err.message || 'Unable to create team.');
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
      <div className="card relative w-full max-w-md p-6">
        <button
          type="button"
          onClick={onClose}
          className="absolute right-4 top-4 rounded-lg p-1.5 text-slate-400 transition hover:bg-slate-100 hover:text-slate-700"
          aria-label="Close modal"
        >
          <X className="h-5 w-5" />
        </button>

        <h2 className="text-xl font-semibold text-slate-900">Create a Team</h2>
        <p className="mt-1 text-sm text-slate-500">
          A unique invite code will be generated automatically so teammates can join.
        </p>

        {eligibleEvents.length === 0 ? (
          <div className="mt-6">
            <Alert
              type="info"
              message="Register for a hackathon first (or leave an existing team for that event) to create a new team."
            />
            <div className="mt-4 flex justify-end">
              <button type="button" onClick={onClose} className="btn-secondary">
                Close
              </button>
            </div>
          </div>
        ) : (
          <form onSubmit={handleSubmit} className="mt-5 space-y-4">
            <Alert type="error" message={error} onClose={() => setError('')} />

            <div>
              <label className="label-text" htmlFor="team-event">
                Hackathon event *
              </label>
              <select
                id="team-event"
                required
                className="input-field"
                value={eventId}
                onChange={(e) => {
                  const id = e.target.value;
                  setEventId(id);
                  const found = eligibleEvents.find((ev) => ev.id === id);
                  if (found) setMaxMembers(found.max_team_size);
                }}
              >
                {eligibleEvents.map((ev) => (
                  <option key={ev.id} value={ev.id}>
                    {ev.title} (Max {ev.max_team_size})
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="label-text" htmlFor="team-name">
                Team name *
              </label>
              <input
                id="team-name"
                type="text"
                required
                minLength={2}
                maxLength={80}
                className="input-field"
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="e.g., Quantum Builders"
              />
            </div>

            <div>
              <label className="label-text" htmlFor="team-size">
                Max members
              </label>
              <select
                id="team-size"
                className="input-field"
                value={maxMembers}
                onChange={(e) => setMaxMembers(Number(e.target.value))}
              >
                {Array.from({ length: Math.max(1, maxAllowed - 1) }, (_, idx) => idx + 2).map(
                  (num) => (
                    <option key={num} value={num}>
                      {num} members
                    </option>
                  )
                )}
              </select>
            </div>

            <div>
              <label className="label-text" htmlFor="team-desc">
                Description (optional)
              </label>
              <textarea
                id="team-desc"
                rows={3}
                maxLength={300}
                className="input-field resize-none"
                value={description}
                onChange={(e) => setDescription(e.target.value)}
                placeholder="Briefly describe what your team is building or who you are looking for..."
              />
            </div>

            <div className="flex items-center justify-end gap-3 border-t border-slate-100 pt-4">
              <button type="button" onClick={onClose} className="btn-secondary">
                Cancel
              </button>
              <button type="submit" disabled={submitting} className="btn-primary">
                {submitting ? 'Creating...' : 'Create Team'}
              </button>
            </div>
          </form>
        )}
      </div>
    </div>
  );
}
