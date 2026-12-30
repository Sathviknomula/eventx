import { useEffect, useState, useCallback, useMemo } from 'react';
import { Link } from 'react-router-dom';
import {
  Calendar,
  MapPin,
  Plus,
  UserPlus,
  Users,
  CalendarCheck2,
  Compass,
  Trash2,
  Check,
  Pencil,
} from 'lucide-react';
import { apiRequest } from '../api/client';
import { useAuth } from '../context/AuthContext';
import { formatDateRange, getInitials } from '../utils/format';
import Alert from '../components/Alert';
import EventCard from '../components/EventCard';
import RegistrationModal from '../components/RegistrationModal';
import TeamCard from '../components/TeamCard';
import CreateTeamModal from '../components/CreateTeamModal';
import JoinTeamModal from '../components/JoinTeamModal';
import EditTeamModal from '../components/EditTeamModal';

export default function DashboardPage() {
  const { user, updateProfile } = useAuth();

  const [registrations, setRegistrations] = useState([]);
  const [teams, setTeams] = useState([]);
  const [events, setEvents] = useState([]);
  const [loading, setLoading] = useState(true);
  const [notice, setNotice] = useState('');
  const [error, setError] = useState('');

  // Modals
  const [regEvent, setRegEvent] = useState(null);
  const [showCreateTeam, setShowCreateTeam] = useState(false);
  const [defaultTeamEventId, setDefaultTeamEventId] = useState('');
  const [showJoinTeam, setShowJoinTeam] = useState(false);
  const [editingTeam, setEditingTeam] = useState(null);

  // Profile editing
  const [editingProfile, setEditingProfile] = useState(false);
  const [profileForm, setProfileForm] = useState({
    full_name: user?.full_name || '',
    organization: user?.organization || '',
  });
  const [savingProfile, setSavingProfile] = useState(false);

  const loadDashboard = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const [regRes, teamRes, evRes] = await Promise.all([
        apiRequest('/api/registrations/mine'),
        apiRequest('/api/teams/mine'),
        apiRequest('/api/events'),
      ]);
      setRegistrations(regRes.registrations || []);
      setTeams(teamRes.teams || []);
      setEvents(evRes.events || []);
    } catch (err) {
      setError(err.message || 'Unable to load dashboard data.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadDashboard();
  }, [loadDashboard]);

  useEffect(() => {
    setProfileForm({
      full_name: user?.full_name || '',
      organization: user?.organization || '',
    });
  }, [user]);

  const flashSuccess = (msg) => {
    setError('');
    setNotice(msg);
  };

  const flashError = (msg) => {
    setNotice('');
    setError(msg);
  };

  // Events the user is registered for and NOT yet on a team for
  const eligibleEventsForTeam = useMemo(() => {
    const teamEventIds = new Set(teams.map((t) => t.event_id));
    return registrations
      .filter((r) => r.event && !teamEventIds.has(r.event_id))
      .map((r) => r.event);
  }, [registrations, teams]);

  const handleSaveProfile = async (e) => {
    e.preventDefault();
    setSavingProfile(true);
    try {
      await updateProfile(profileForm);
      setEditingProfile(false);
      flashSuccess('Profile updated successfully.');
    } catch (err) {
      flashError(err.message || 'Could not update profile.');
    } finally {
      setSavingProfile(false);
    }
  };

  const handleCancelRegistration = async (reg) => {
    if (!window.confirm(`Cancel your registration for "${reg.event?.title}"?`)) return;
    try {
      const res = await apiRequest(`/api/registrations/${reg.id}`, { method: 'DELETE' });
      flashSuccess(res.message || 'Registration cancelled.');
      await loadDashboard();
    } catch (err) {
      flashError(err.message || 'Could not cancel registration.');
    }
  };

  const handleRegenerateCode = async (team) => {
    try {
      const res = await apiRequest(`/api/teams/${team.id}/regenerate-code`, {
        method: 'POST',
      });
      flashSuccess(res.message || 'Invite code regenerated.');
      await loadDashboard();
    } catch (err) {
      flashError(err.message || 'Could not regenerate team code.');
    }
  };

  const handleDeleteTeam = async (team) => {
    if (!window.confirm(`Delete team "${team.name}"? This will remove all members.`)) return;
    try {
      const res = await apiRequest(`/api/teams/${team.id}`, { method: 'DELETE' });
      flashSuccess(res.message || 'Team deleted.');
      await loadDashboard();
    } catch (err) {
      flashError(err.message || 'Could not delete team.');
    }
  };

  const handleRemoveMember = async (team, member) => {
    if (!window.confirm(`Remove ${member.full_name} from "${team.name}"?`)) return;
    try {
      const res = await apiRequest(`/api/teams/${team.id}/members/${member.user_id}`, {
        method: 'DELETE',
      });
      flashSuccess(res.message || 'Member removed.');
      await loadDashboard();
    } catch (err) {
      flashError(err.message || 'Could not remove member.');
    }
  };

  const handleLeaveTeam = async (team) => {
    if (!window.confirm(`Leave team "${team.name}"?`)) return;
    try {
      const res = await apiRequest(`/api/teams/${team.id}/members/${user.id}`, {
        method: 'DELETE',
      });
      flashSuccess(res.message || 'You left the team.');
      await loadDashboard();
    } catch (err) {
      flashError(err.message || 'Could not leave team.');
    }
  };

  const availableHackathons = useMemo(
    () => events.filter((ev) => !ev.is_registered),
    [events]
  );

  return (
    <div className="mx-auto max-w-6xl px-4 py-10 sm:px-6">
      {/* Header & Quick Actions */}
      <div className="flex flex-col justify-between gap-4 border-b border-slate-200 pb-6 sm:flex-row sm:items-center">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight text-slate-900 sm:text-3xl">
            Participant Dashboard
          </h1>
          <p className="mt-1 text-sm text-slate-500">
            Manage your profile, registered hackathons, and teams.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <button
            type="button"
            onClick={() => setShowJoinTeam(true)}
            className="btn-secondary"
          >
            <UserPlus className="h-4 w-4" />
            Join with Code
          </button>
          <button
            type="button"
            onClick={() => {
              setDefaultTeamEventId('');
              setShowCreateTeam(true);
            }}
            className="btn-primary"
          >
            <Plus className="h-4 w-4" />
            Create Team
          </button>
        </div>
      </div>

      <Alert type="success" message={notice} onClose={() => setNotice('')} className="mt-6" />
      <Alert type="error" message={error} onClose={() => setError('')} className="mt-6" />

      {/* Stats Row */}
      <div className="mt-6 grid gap-4 sm:grid-cols-3">
        <div className="card p-5">
          <div className="flex items-center justify-between">
            <span className="text-sm font-medium text-slate-500">Registered Events</span>
            <CalendarCheck2 className="h-4 w-4 text-blue-600" />
          </div>
          <p className="mt-2 text-2xl font-semibold text-slate-900">{registrations.length}</p>
        </div>
        <div className="card p-5">
          <div className="flex items-center justify-between">
            <span className="text-sm font-medium text-slate-500">My Teams</span>
            <Users className="h-4 w-4 text-blue-600" />
          </div>
          <p className="mt-2 text-2xl font-semibold text-slate-900">{teams.length}</p>
        </div>
        <div className="card p-5">
          <div className="flex items-center justify-between">
            <span className="text-sm font-medium text-slate-500">Available Hackathons</span>
            <Compass className="h-4 w-4 text-blue-600" />
          </div>
          <p className="mt-2 text-2xl font-semibold text-slate-900">{events.length}</p>
        </div>
      </div>

      {/* User Profile Card */}
      <section className="card mt-8 p-6">
        <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-start">
          <div className="flex items-center gap-4">
            <span className="flex h-12 w-12 shrink-0 items-center justify-center rounded-full bg-slate-900 text-sm font-semibold text-white">
              {getInitials(user?.full_name)}
            </span>
            <div>
              <h2 className="text-lg font-semibold text-slate-900">{user?.full_name}</h2>
              <p className="text-sm text-slate-500">{user?.email}</p>
              <p className="mt-0.5 text-xs text-slate-500">
                {user?.organization ? user.organization : 'No college or organization added'}
              </p>
            </div>
          </div>

          {!editingProfile && (
            <button
              type="button"
              onClick={() => setEditingProfile(true)}
              className="btn-secondary px-3 py-1.5 text-xs"
            >
              <Pencil className="h-3.5 w-3.5" />
              Edit Profile
            </button>
          )}
        </div>

        {editingProfile && (
          <form
            onSubmit={handleSaveProfile}
            className="mt-5 grid gap-4 border-t border-slate-100 pt-5 sm:grid-cols-2"
          >
            <div>
              <label className="label-text" htmlFor="prof-name">
                Full name
              </label>
              <input
                id="prof-name"
                type="text"
                required
                className="input-field"
                value={profileForm.full_name}
                onChange={(e) => setProfileForm({ ...profileForm, full_name: e.target.value })}
              />
            </div>
            <div>
              <label className="label-text" htmlFor="prof-org">
                College / Organization
              </label>
              <input
                id="prof-org"
                type="text"
                className="input-field"
                value={profileForm.organization}
                onChange={(e) => setProfileForm({ ...profileForm, organization: e.target.value })}
              />
            </div>
            <div className="flex items-center gap-2 sm:col-span-2">
              <button type="submit" disabled={savingProfile} className="btn-primary px-4 py-2 text-xs">
                <Check className="h-3.5 w-3.5" />
                {savingProfile ? 'Saving...' : 'Save Profile'}
              </button>
              <button
                type="button"
                onClick={() => setEditingProfile(false)}
                className="btn-secondary px-4 py-2 text-xs"
              >
                Cancel
              </button>
            </div>
          </form>
        )}
      </section>

      {loading ? (
        <div className="mt-8 grid gap-4">
          <div className="card h-36 animate-pulse bg-slate-50" />
          <div className="card h-48 animate-pulse bg-slate-50" />
        </div>
      ) : (
        <>
          {/* Registered Events */}
          <section className="mt-10">
            <div className="mb-4 flex items-center justify-between">
              <h2 className="text-xl font-semibold tracking-tight text-slate-900">
                My Registered Events
              </h2>
              <Link to="/events" className="text-sm font-medium text-blue-600 hover:text-blue-700">
                Browse all
              </Link>
            </div>

            {registrations.length === 0 ? (
              <div className="card p-8 text-center">
                <p className="text-sm font-medium text-slate-900">
                  You haven&apos;t registered for any hackathons yet.
                </p>
                <p className="mt-1 text-sm text-slate-500">
                  Pick an event below to register and unlock team creation.
                </p>
              </div>
            ) : (
              <div className="grid gap-4 md:grid-cols-2">
                {registrations.map((reg) => (
                  <div key={reg.id} className="card flex flex-col justify-between p-5">
                    <div>
                      <div className="flex items-start justify-between gap-2">
                        <h3 className="text-base font-semibold text-slate-900">
                          <Link
                            to={`/events/${reg.event?.slug}`}
                            className="transition hover:text-blue-700"
                          >
                            {reg.event?.title}
                          </Link>
                        </h3>
                        <span className="shrink-0 rounded-full border border-emerald-200 bg-emerald-50 px-2.5 py-0.5 text-xs font-medium text-emerald-700">
                          Confirmed
                        </span>
                      </div>

                      <div className="mt-2 flex flex-wrap gap-x-4 gap-y-1 text-xs text-slate-500">
                        <span className="inline-flex items-center gap-1">
                          <Calendar className="h-3.5 w-3.5" />
                          {formatDateRange(reg.event?.event_date, reg.event?.end_date)}
                        </span>
                        <span className="inline-flex items-center gap-1">
                          <MapPin className="h-3.5 w-3.5" />
                          {reg.event?.location}
                        </span>
                      </div>

                      <div className="mt-3 flex flex-wrap gap-2 text-xs">
                        <span className="rounded-md bg-slate-100 px-2 py-0.5 text-slate-700">
                          Track: {reg.track}
                        </span>
                        <span className="rounded-md bg-slate-100 px-2 py-0.5 text-slate-700">
                          {reg.experience_level}
                        </span>
                        {reg.team && (
                          <span className="rounded-md bg-blue-50 px-2 py-0.5 font-medium text-blue-700">
                            Team: {reg.team.name}
                          </span>
                        )}
                      </div>
                    </div>

                    <div className="mt-4 flex flex-wrap items-center justify-between gap-2 border-t border-slate-100 pt-3">
                      {reg.team ? (
                        <span className="font-mono text-xs text-slate-600">
                          Invite code: <span className="font-semibold">{reg.team.team_code}</span>
                        </span>
                      ) : (
                        <button
                          type="button"
                          onClick={() => {
                            setDefaultTeamEventId(reg.event_id);
                            setShowCreateTeam(true);
                          }}
                          className="btn-secondary px-3 py-1.5 text-xs"
                        >
                          <Plus className="h-3.5 w-3.5" />
                          Create Team
                        </button>
                      )}

                      <button
                        type="button"
                        onClick={() => handleCancelRegistration(reg)}
                        className="inline-flex items-center gap-1 rounded-md px-2 py-1 text-xs font-medium text-red-600 transition hover:bg-red-50"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                        Cancel
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </section>

          {/* Team Management */}
          <section className="mt-10">
            <div className="mb-4 flex flex-col justify-between gap-3 sm:flex-row sm:items-center">
              <div>
                <h2 className="text-xl font-semibold tracking-tight text-slate-900">
                  Team Management
                </h2>
                <p className="text-sm text-slate-500">
                  Create a team to get an invite code, or join an existing team with a code.
                </p>
              </div>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => setShowJoinTeam(true)}
                  className="btn-secondary px-3.5 py-2 text-xs"
                >
                  <UserPlus className="h-3.5 w-3.5" />
                  Join Team
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setDefaultTeamEventId('');
                    setShowCreateTeam(true);
                  }}
                  className="btn-primary px-3.5 py-2 text-xs"
                >
                  <Plus className="h-3.5 w-3.5" />
                  Create Team
                </button>
              </div>
            </div>

            {teams.length === 0 ? (
              <div className="card p-8 text-center">
                <p className="text-sm font-medium text-slate-900">You are not in a team yet.</p>
                <p className="mt-1 text-sm text-slate-500">
                  Register for a hackathon, then create a team or enter a teammate&apos;s invite code.
                </p>
              </div>
            ) : (
              <div className="grid gap-5">
                {teams.map((team) => (
                  <TeamCard
                    key={team.id}
                    team={team}
                    currentUserId={user?.id}
                    onEdit={(t) => setEditingTeam(t)}
                    onRegenerateCode={handleRegenerateCode}
                    onDelete={handleDeleteTeam}
                    onRemoveMember={handleRemoveMember}
                    onLeaveTeam={handleLeaveTeam}
                  />
                ))}
              </div>
            )}
          </section>

          {/* Available Hackathons */}
          <section className="mt-12">
            <div className="mb-4">
              <h2 className="text-xl font-semibold tracking-tight text-slate-900">
                Available Hackathons
              </h2>
              <p className="text-sm text-slate-500">
                Discover more events open for registration.
              </p>
            </div>

            {availableHackathons.length === 0 ? (
              <div className="card p-6 text-sm text-slate-600">
                You are registered for all currently listed hackathons.
              </div>
            ) : (
              <div className="grid gap-6 md:grid-cols-2 lg:grid-cols-3">
                {availableHackathons.map((event) => (
                  <EventCard
                    key={event.id}
                    event={event}
                    onRegisterClick={(ev) => setRegEvent(ev)}
                  />
                ))}
              </div>
            )}
          </section>
        </>
      )}

      {/* Modals */}
      <RegistrationModal
        event={regEvent}
        isOpen={Boolean(regEvent)}
        onClose={() => setRegEvent(null)}
        onSuccess={(data) => {
          flashSuccess(data.message || 'Registered successfully.');
          loadDashboard();
        }}
      />

      <CreateTeamModal
        isOpen={showCreateTeam}
        onClose={() => setShowCreateTeam(false)}
        eligibleEvents={eligibleEventsForTeam}
        defaultEventId={defaultTeamEventId}
        onSuccess={(data) => {
          flashSuccess(data.message || 'Team created.');
          loadDashboard();
        }}
      />

      <JoinTeamModal
        isOpen={showJoinTeam}
        onClose={() => setShowJoinTeam(false)}
        onSuccess={(data) => {
          flashSuccess(data.message || 'Joined team successfully.');
          loadDashboard();
        }}
      />

      <EditTeamModal
        isOpen={Boolean(editingTeam)}
        team={editingTeam}
        onClose={() => setEditingTeam(null)}
        onSuccess={(data) => {
          flashSuccess(data.message || 'Team updated.');
          loadDashboard();
        }}
      />
    </div>
  );
}
