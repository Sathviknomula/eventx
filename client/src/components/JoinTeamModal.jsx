import { useState, useEffect } from 'react';
import { Link } from 'react-router-dom';
import { X } from 'lucide-react';
import { apiRequest } from '../api/client';
import Alert from './Alert';

export default function JoinTeamModal({ isOpen, onClose, onSuccess }) {
  const [code, setCode] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');
  const [requiredEventSlug, setRequiredEventSlug] = useState('');

  useEffect(() => {
    if (isOpen) {
      setCode('');
      setError('');
      setRequiredEventSlug('');
    }
  }, [isOpen]);

  if (!isOpen) return null;

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');
    setRequiredEventSlug('');
    setSubmitting(true);
    try {
      const data = await apiRequest('/api/teams/join', {
        method: 'POST',
        body: JSON.stringify({ team_code: code.trim().toUpperCase() }),
      });
      onSuccess?.(data);
      onClose?.();
    } catch (err) {
      setError(err.message || 'Unable to join team.');
      if (err.data?.event_slug) {
        setRequiredEventSlug(err.data.event_slug);
      }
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

        <h2 className="text-xl font-semibold text-slate-900">Join a Team</h2>
        <p className="mt-1 text-sm text-slate-500">
          Enter the invite code shared by your team leader. You must be registered for the same hackathon.
        </p>

        <form onSubmit={handleSubmit} className="mt-5 space-y-4">
          <Alert type="error" message={error} onClose={() => setError('')} />
          {requiredEventSlug && (
            <Link
              to={`/events/${requiredEventSlug}`}
              onClick={onClose}
              className="btn-secondary w-full text-xs"
            >
              Go to Hackathon Registration Page
            </Link>
          )}

          <div>
            <label className="label-text" htmlFor="join-code">
              Team invite code *
            </label>
            <input
              id="join-code"
              type="text"
              required
              className="input-field font-mono uppercase tracking-widest"
              value={code}
              onChange={(e) => setCode(e.target.value.toUpperCase())}
              placeholder="EVX-XXXXXX"
            />
          </div>

          <div className="flex items-center justify-end gap-3 border-t border-slate-100 pt-4">
            <button type="button" onClick={onClose} className="btn-secondary">
              Cancel
            </button>
            <button type="submit" disabled={submitting} className="btn-primary">
              {submitting ? 'Joining...' : 'Join Team'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
