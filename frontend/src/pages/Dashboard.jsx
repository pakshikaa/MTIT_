import { useEffect, useState } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import {
  Plus,
  Clock,
  Ticket,
  Users,
  CheckCircle2,
  AlertCircle,
  ChevronRight,
  User as UserIcon,
  Pencil,
  Trash2,
  Bell,
  Star,
  MessageSquare,
} from 'lucide-react';
import { ticketApi, notificationApi, authApi, staffApi } from '../services/api';

const Dashboard = ({ user }) => {
  const [tickets, setTickets] = useState([]);
  const [notifications, setNotifications] = useState([]);
  const [assignments, setAssignments] = useState([]);
  const [toast, setToast] = useState(null);
  const [showCreateModal, setShowCreateModal] = useState(false);
  const [newTicket, setNewTicket] = useState({ title: '', description: '', category: 'Maintenance' });
  const [loading, setLoading] = useState(true);
  const [staffUsers, setStaffUsers] = useState([]);
  const [showAssignModal, setShowAssignModal] = useState(null);
  const [ticketIdQuery, setTicketIdQuery] = useState('');
  const [staffIdQuery, setStaffIdQuery] = useState('');
  const [notificationTypeFilter, setNotificationTypeFilter] = useState('');
  const [unreadOnly, setUnreadOnly] = useState(false);
  const [unreadCount, setUnreadCount] = useState(0);
  const [showFeedbackModal, setShowFeedbackModal] = useState(null);
  const [feedbackForm, setFeedbackForm] = useState({ rating: 5, comment: '' });

  useEffect(() => {
    fetchData();

    if (user.role === 'Admin') {
      fetchStaff();
    }

    const interval = setInterval(fetchData, 5000);
    return () => clearInterval(interval);
  }, []);

  const showToast = (message, type) => {
    setToast({ message, type });
    setTimeout(() => setToast(null), 4000);
  };

  const fetchStaff = async () => {
    try {
      const { data } = await authApi.getAllUsers();
      setStaffUsers(data.filter((staffUser) => staffUser.role === 'Staff'));
    } catch (err) {
      console.error('Error fetching staff:', err);
    }
  };

  const fetchData = async () => {
    try {
      const [ticketRes, notifyRes, assignRes] = await Promise.all([
        ticketApi.getAll(),
        notificationApi.getForUser(user._id, {
          unread: unreadOnly,
          type: notificationTypeFilter || undefined,
        }).catch(() => ({ data: { items: [], unreadCount: 0 } })),
        staffApi.getAllAssignments().catch(() => ({ data: [] })),
      ]);

      const ticketData = ticketRes.data;
      const assignmentsData = assignRes.data;

      if (user.role === 'Student') {
        setTickets(ticketData.filter((ticket) => ticket.userId === user._id));
      } else if (user.role === 'Staff') {
        const myAssignedTicketIds = assignmentsData
          .filter((assignment) => assignment.staffId === user._id)
          .map((assignment) => assignment.ticketId);

        setTickets(ticketData.filter((ticket) => myAssignedTicketIds.includes(ticket._id)));
      } else {
        setTickets(ticketData);
      }

      setNotifications(notifyRes.data.items || []);
      setUnreadCount(notifyRes.data.unreadCount || 0);
      setAssignments(assignmentsData);
    } catch (err) {
      console.error('Error fetching dashboard data:', err);
    } finally {
      setLoading(false);
    }
  };

  const handleAssign = async (staff) => {
    const selectedTicket = tickets.find((ticket) => ticket._id === showAssignModal?.ticketId);

    try {
      if (showAssignModal?.mode === 'edit' && showAssignModal.assignmentId) {
        await staffApi.updateAssignment(showAssignModal.assignmentId, {
          staffId: staff._id,
          staffName: staff.name,
        });
        showToast(`Ticket reassigned to ${staff.name}.`, 'success');
      } else {
        await staffApi.assign({
          ticketId: showAssignModal.ticketId,
          staffId: staff._id,
          staffName: staff.name,
        });
        showToast(`Ticket "${selectedTicket?.title || ''}" assigned to ${staff.name}.`, 'success');
      }

      setShowAssignModal(null);
      fetchData();
    } catch (err) {
      const message = err?.response?.data?.message || 'Failed to assign ticket';
      showToast(message, 'error');
    }
  };

  const handleDeleteAssignment = async (assignmentId) => {
    try {
      await staffApi.deleteAssignment(assignmentId);
      showToast('Assignment removed successfully.', 'success');
      fetchData();
    } catch (err) {
      const message = err?.response?.data?.message || 'Failed to remove assignment';
      showToast(message, 'error');
    }
  };

  const handleMarkNotificationRead = async (notificationId) => {
    try {
      await notificationApi.markRead(notificationId);
      fetchData();
    } catch (err) {
      showToast('Failed to mark notification as read', 'error');
    }
  };

  const handleMarkAllNotificationsRead = async () => {
    try {
      await notificationApi.markAllRead(user._id);
      fetchData();
      showToast('All notifications marked as read.', 'success');
    } catch (err) {
      showToast('Failed to update notifications', 'error');
    }
  };

  const handleDeleteNotification = async (notificationId) => {
    try {
      await notificationApi.delete(notificationId);
      fetchData();
      showToast('Notification removed successfully.', 'success');
    } catch (err) {
      showToast('Failed to delete notification', 'error');
    }
  };

  const handleCreateTicket = async (e) => {
    e.preventDefault();

    try {
      await ticketApi.create({ ...newTicket, userId: user._id });
      setShowCreateModal(false);
      setNewTicket({ title: '', description: '', category: 'Maintenance' });
      fetchData();
      showToast('Ticket created successfully.', 'success');
    } catch (err) {
      showToast('Failed to create ticket', 'error');
    }
  };

  const handleUpdateStatus = async (ticketId, newStatus) => {
    try {
      await ticketApi.updateStatus(ticketId, newStatus);
      fetchData();
      showToast(`Status updated to ${newStatus}.`, 'success');
    } catch (err) {
      showToast('Failed to update status', 'error');
    }
  };

  const handleSubmitFeedback = async (e) => {
    e.preventDefault();

    try {
      const feedbackPayload = {
        userId: user._id,
        rating: feedbackForm.rating,
        comment: feedbackForm.comment,
      };

      if (showFeedbackModal.feedback) {
        await ticketApi.updateFeedback(showFeedbackModal._id, feedbackPayload);
      } else {
        await ticketApi.createFeedback(showFeedbackModal._id, feedbackPayload);
      }

      setShowFeedbackModal(null);
      setFeedbackForm({ rating: 5, comment: '' });
      fetchData();
      showToast(showFeedbackModal.feedback ? 'Feedback updated successfully.' : 'Feedback submitted successfully.', 'success');
    } catch (err) {
      const message = err?.response?.data?.message || 'Failed to submit feedback';
      showToast(message, 'error');
    }
  };

  const handleDeleteFeedback = async () => {
    if (!showFeedbackModal) {
      return;
    }

    try {
      await ticketApi.deleteFeedback(showFeedbackModal._id, user._id);
      setShowFeedbackModal(null);
      setFeedbackForm({ rating: 5, comment: '' });
      fetchData();
      showToast('Feedback deleted successfully.', 'success');
    } catch (err) {
      const message = err?.response?.data?.message || 'Failed to delete feedback';
      showToast(message, 'error');
    }
  };

  const getStatusColor = (status) => {
    switch (status) {
      case 'Open':
        return { bg: 'bg-playful-corallight', accent: 'bg-playful-coral' };
      case 'In-Progress':
        return { bg: 'bg-playful-yellowlight', accent: 'bg-playful-yellow' };
      case 'Resolved':
        return { bg: 'bg-playful-greenlight', accent: 'bg-playful-green' };
      default:
        return { bg: 'bg-slate-100', accent: 'bg-slate-400' };
    }
  };

  const filteredTickets = tickets.filter((ticket) => {
    const assignment = assignments.find((item) => item.ticketId === ticket._id);
    const matchesTicketId = ticketIdQuery
      ? ticket._id.toLowerCase().includes(ticketIdQuery.toLowerCase())
      : true;
    const matchesStaffId = staffIdQuery
      ? assignment?.staffId?.toLowerCase().includes(staffIdQuery.toLowerCase())
      : true;

    return matchesTicketId && matchesStaffId;
  });

  useEffect(() => {
    fetchData();
  }, [notificationTypeFilter, unreadOnly]);

  return (
    <div className="space-y-10 animate-in fade-in duration-500">
      <div className="flex flex-col gap-4 md:flex-row md:items-center md:justify-between">
        <h1 className="text-4xl font-extrabold tracking-tight text-slate-800">Dashboard</h1>
          <div className="flex items-center gap-4">
          <div className="flex items-center gap-2 rounded-full bg-white px-6 py-2.5 text-sm font-bold text-slate-500 shadow-sm">
            <span className="h-2 w-2 animate-pulse rounded-full bg-playful-coral"></span>
            {tickets.filter((ticket) => ticket.status === 'Open').length} Alerts
          </div>
          <div className="flex items-center gap-2 rounded-full bg-white px-5 py-2.5 text-sm font-bold text-slate-500 shadow-sm">
            <Bell size={16} className="text-playful-yellow" />
            {unreadCount} Unread
          </div>
          {user.role === 'Student' && (
            <button onClick={() => setShowCreateModal(true)} className="btn-primary flex items-center gap-2 text-sm">
              <Plus size={18} /> New Request
            </button>
          )}
        </div>
      </div>

      <div className="grid grid-cols-1 gap-8 lg:grid-cols-2">
        <div className="playful-card flex items-center justify-around p-10 text-center">
          <div>
            <h2 className="mb-2 text-lg font-bold text-slate-600">Total Requests</h2>
            <div className="text-6xl font-extrabold text-slate-800">{tickets.length}</div>
          </div>
          <div className="h-24 w-px bg-slate-100"></div>
          <div>
            <h2 className="mb-2 text-lg font-bold text-slate-600">Work Assigned</h2>
            <div className="text-6xl font-extrabold text-slate-800">{assignments.length}</div>
          </div>
        </div>

        <div className="flex h-[200px] overflow-hidden rounded-[2.5rem] shadow-sm">
          <div className="relative flex flex-1 flex-col justify-center bg-playful-green p-6 text-white">
            <div className="absolute right-4 top-4 flex h-8 w-8 items-center justify-center rounded-full bg-white/20">
              <CheckCircle2 size={16} />
            </div>
            <div className="mb-2 text-5xl font-extrabold">{tickets.filter((ticket) => ticket.status === 'Resolved').length}</div>
            <div className="text-sm font-bold leading-tight opacity-90">Resolved<br />Tickets</div>
          </div>
          <div className="relative flex flex-1 flex-col justify-center bg-playful-yellow p-6 text-white">
            <div className="absolute right-4 top-4 flex h-8 w-8 items-center justify-center rounded-full bg-white/20">
              <Clock size={16} />
            </div>
            <div className="mb-2 text-5xl font-extrabold">{tickets.filter((ticket) => ticket.status === 'In-Progress').length}</div>
            <div className="text-sm font-bold leading-tight opacity-90">In-Progress<br />Tickets</div>
          </div>
          <div className="relative flex flex-1 flex-col justify-center bg-playful-coral p-6 text-white">
            <div className="absolute right-4 top-4 flex h-8 w-8 items-center justify-center rounded-full bg-white/20">
              <AlertCircle size={16} />
            </div>
            <div className="mb-2 text-5xl font-extrabold">{tickets.filter((ticket) => ticket.status === 'Open').length}</div>
            <div className="text-sm font-bold leading-tight opacity-90">Open<br />Tickets</div>
          </div>
        </div>
      </div>

      <div className="grid grid-cols-1 gap-8 lg:grid-cols-3">
        <div className="space-y-4 lg:col-span-2">
          <h2 className="mb-4 px-2 text-2xl font-bold text-slate-800">Service Requests</h2>

          <div className="playful-card grid grid-cols-1 gap-4 p-5 md:grid-cols-2">
            <div className="space-y-2">
              <label className="text-xs font-extrabold uppercase tracking-[0.2em] text-slate-400">Search By Ticket ID</label>
              <input
                className="input-field w-full"
                placeholder="Enter ticket id"
                value={ticketIdQuery}
                onChange={(e) => setTicketIdQuery(e.target.value)}
              />
            </div>
            <div className="space-y-2">
              <label className="text-xs font-extrabold uppercase tracking-[0.2em] text-slate-400">Search By Staff ID</label>
              <input
                className="input-field w-full"
                placeholder="Enter staff id"
                value={staffIdQuery}
                onChange={(e) => setStaffIdQuery(e.target.value)}
              />
            </div>
          </div>

          <div className="playful-card p-8">
            <div className="mb-6 flex border-b border-slate-100 px-4 pb-4 text-sm font-bold uppercase tracking-wider text-slate-400">
              <div className="w-1/3">Title & Request</div>
              <div className="w-1/4">Category</div>
              <div className="w-1/4">Status Tracker</div>
              <div className="flex-1 text-center">Actions</div>
            </div>

            {loading ? (
              <div className="flex justify-center py-10">
                <div className="h-8 w-8 animate-spin rounded-full border-b-2 border-slate-800"></div>
              </div>
            ) : filteredTickets.length === 0 ? (
              <div className="py-12 text-center font-bold text-slate-400">No tickets found.</div>
            ) : (
              <div className="space-y-4">
                {filteredTickets.map((ticket) => {
                  const { bg, accent } = getStatusColor(ticket.status);
                  const assignment = assignments.find((item) => item.ticketId === ticket._id);

                  return (
                    <motion.div
                      layout
                      key={ticket._id}
                      className={`flex items-center gap-4 rounded-[2rem] p-4 transition-all hover:scale-[1.01] ${bg}`}
                    >
                      <div className="w-1/3 px-2">
                        <div className="flex items-center gap-4">
                          <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl bg-white/60 text-slate-500 shadow-sm">
                            <Ticket size={24} />
                          </div>
                          <div>
                            <h3 className="line-clamp-1 text-[15px] font-bold leading-tight text-slate-800">{ticket.title}</h3>
                            <p className="mt-0.5 line-clamp-1 text-xs font-semibold text-slate-600">#{ticket._id.slice(-6)}</p>
                          </div>
                        </div>
                      </div>

                      <div className="w-1/4">
                        <p className="text-sm font-bold text-slate-700">{ticket.category}</p>
                        {assignment ? (
                          <div className="mt-1.5 flex items-center gap-1.5 text-[11px] font-extrabold uppercase tracking-wide text-slate-500">
                            <UserIcon size={12} className="text-playful-green" />
                            {assignment.staffName}
                          </div>
                        ) : (
                          <div className="mt-1.5 flex items-center gap-1.5 text-[11px] font-extrabold uppercase tracking-wide text-slate-400">
                            <AlertCircle size={12} />
                            Unassigned
                          </div>
                        )}
                        {ticket.feedback && (
                          <div className="mt-2 flex items-center gap-1.5 text-[11px] font-extrabold uppercase tracking-wide text-playful-yellow">
                            <Star size={12} className="fill-playful-yellow text-playful-yellow" />
                            {ticket.feedback.rating}/5 Feedback
                          </div>
                        )}
                      </div>

                      <div className="w-1/4">
                        <div className="flex items-center">
                          <div className={`${accent} min-w-[100px] rounded-l-2xl px-4 py-2 text-center text-[11px] font-bold uppercase tracking-wide text-white shadow-sm`}>
                            {ticket.status}
                          </div>
                          <div className="rounded-r-2xl bg-white/80 px-6 py-4 shadow-sm"></div>
                        </div>
                      </div>

                      <div className="flex flex-1 items-center justify-center gap-2">
                        {user.role === 'Admin' ? (
                          <>
                            <button
                              onClick={() =>
                                setShowAssignModal({
                                  ticketId: ticket._id,
                                  assignmentId: assignment?._id || null,
                                  mode: assignment ? 'edit' : 'create',
                                })
                              }
                              className="flex h-10 w-10 items-center justify-center rounded-full bg-white text-slate-600 shadow-sm transition-colors hover:bg-slate-800 hover:text-white"
                              title={assignment ? 'Reassign staff' : 'Assign staff'}
                            >
                              {assignment ? <Pencil size={16} /> : <Users size={16} />}
                            </button>
                            {assignment && (
                              <button
                                onClick={() => handleDeleteAssignment(assignment._id)}
                                className="flex h-10 w-10 items-center justify-center rounded-full bg-white text-slate-600 shadow-sm transition-colors hover:bg-playful-coral hover:text-white"
                                title="Remove assignment"
                              >
                                <Trash2 size={16} />
                              </button>
                            )}
                            <select
                              className="rounded-xl border-2 border-transparent bg-white px-2 py-1 text-xs font-bold text-slate-700 shadow-sm outline-none focus:border-slate-300"
                              value={ticket.status}
                              onChange={(e) => handleUpdateStatus(ticket._id, e.target.value)}
                            >
                              <option value="Open">Open</option>
                              <option value="In-Progress">In-Progress</option>
                              <option value="Resolved">Resolved</option>
                              <option value="Closed">Closed</option>
                            </select>
                          </>
                        ) : user.role !== 'Student' ? (
                          <select
                            className="rounded-xl border-2 border-transparent bg-white px-2 py-1 text-xs font-bold text-slate-700 shadow-sm outline-none focus:border-slate-300"
                            value={ticket.status}
                            onChange={(e) => handleUpdateStatus(ticket._id, e.target.value)}
                          >
                            <option value="Open">Open</option>
                            <option value="In-Progress">In-Progress</option>
                            <option value="Resolved">Resolved</option>
                            <option value="Closed">Closed</option>
                          </select>
                        ) : (
                          <>
                            {['Resolved', 'Closed'].includes(ticket.status) && (
                              <button
                                onClick={() => {
                                  setShowFeedbackModal(ticket);
                                  setFeedbackForm({
                                    rating: ticket.feedback?.rating || 5,
                                    comment: ticket.feedback?.comment || '',
                                  });
                                }}
                                className="flex items-center gap-2 rounded-full bg-white px-4 py-2 text-xs font-bold text-slate-600 shadow-sm transition-colors hover:bg-slate-800 hover:text-white"
                              >
                                <MessageSquare size={14} />
                                {ticket.feedback ? 'Edit Feedback' : 'Add Feedback'}
                              </button>
                            )}
                            {ticket.feedback ? (
                              <div className="rounded-2xl bg-white/70 px-3 py-2 text-xs font-semibold text-slate-600 shadow-sm">
                                "{ticket.feedback.comment}"
                              </div>
                            ) : (
                              <div className="flex h-10 w-10 items-center justify-center rounded-full bg-white/50 text-slate-400">
                                <CheckCircle2 size={16} />
                              </div>
                            )}
                          </>
                        )}
                      </div>
                    </motion.div>
                  );
                })}
              </div>
            )}
          </div>
        </div>

        <div>
          <div className="mb-4 flex items-center justify-between gap-3 px-2">
            <h2 className="text-2xl font-bold text-slate-800">Updates</h2>
            <button
              onClick={handleMarkAllNotificationsRead}
              className="rounded-full bg-white px-4 py-2 text-xs font-bold text-slate-600 shadow-sm transition-colors hover:bg-slate-800 hover:text-white"
            >
              Mark All Read
            </button>
          </div>
          <div className="playful-card p-8">
            <div className="mb-4 space-y-3">
              <select
                className="input-field w-full"
                value={notificationTypeFilter}
                onChange={(e) => setNotificationTypeFilter(e.target.value)}
              >
                <option value="">All Notification Types</option>
                <option value="Status Change">Status Change</option>
                <option value="Assignment">Assignment</option>
                <option value="Feedback">Feedback</option>
                <option value="System Alert">System Alert</option>
              </select>
              <label className="flex items-center gap-2 text-sm font-bold text-slate-600">
                <input
                  type="checkbox"
                  checked={unreadOnly}
                  onChange={(e) => setUnreadOnly(e.target.checked)}
                />
                Show unread only
              </label>
            </div>
            <div className="custom-scrollbar max-h-[500px] space-y-4 overflow-y-auto pr-2">
              {notifications.length === 0 ? (
                <p className="py-8 text-center font-bold text-slate-400">No new updates</p>
              ) : (
                notifications.map((notif) => (
                  <div key={notif._id} className={`rounded-2xl border p-4 transition-colors hover:border-slate-300 ${notif.isRead ? 'border-slate-100 bg-slate-50' : 'border-playful-yellow bg-white'}`}>
                    <div className="mb-2 flex items-start justify-between gap-3">
                      <div>
                        <p className="text-xs font-extrabold uppercase tracking-[0.2em] text-slate-400">{notif.type}</p>
                        <p className="text-sm font-bold leading-snug text-slate-800">{notif.title}</p>
                      </div>
                      {!notif.isRead && <span className="rounded-full bg-playful-yellow px-2 py-1 text-[10px] font-extrabold uppercase text-white">New</span>}
                    </div>
                    <p className="text-sm font-medium leading-snug text-slate-600">{notif.message}</p>
                    <div className="mt-3 flex items-center justify-between gap-2">
                      <span className="flex items-center gap-1 text-xs font-semibold text-slate-400">
                        <Clock size={12} />
                        {new Date(notif.createdAt).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                      </span>
                      <div className="flex items-center gap-2">
                        {!notif.isRead && (
                          <button
                            onClick={() => handleMarkNotificationRead(notif._id)}
                            className="rounded-full bg-white px-3 py-1.5 text-[11px] font-bold text-slate-600 shadow-sm transition-colors hover:bg-slate-800 hover:text-white"
                          >
                            Mark Read
                          </button>
                        )}
                        <button
                          onClick={() => handleDeleteNotification(notif._id)}
                          className="rounded-full bg-white p-2 text-slate-500 shadow-sm transition-colors hover:bg-playful-coral hover:text-white"
                        >
                          <Trash2 size={14} />
                        </button>
                      </div>
                    </div>
                  </div>
                ))
              )}
            </div>
          </div>
        </div>
      </div>

      <AnimatePresence>
        {showCreateModal && (
          <div className="fixed inset-0 z-[100] flex items-center justify-center px-4">
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              onClick={() => setShowCreateModal(false)}
              className="absolute inset-0 bg-slate-900/40 backdrop-blur-sm"
            />
            <motion.div
              initial={{ opacity: 0, scale: 0.95, y: 20 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              exit={{ opacity: 0, scale: 0.95, y: 20 }}
              className="playful-card relative z-10 w-full max-w-lg p-8"
            >
              <h2 className="mb-6 border-b border-slate-100 pb-4 text-2xl font-extrabold text-slate-800">Create New Request</h2>
              <form onSubmit={handleCreateTicket} className="space-y-5">
                <div className="space-y-2">
                  <label className="text-sm font-bold text-slate-700">Issue Title</label>
                  <input
                    required
                    className="input-field w-full"
                    placeholder="Short summary of the issue"
                    value={newTicket.title}
                    onChange={(e) => setNewTicket({ ...newTicket, title: e.target.value })}
                  />
                </div>

                <div className="space-y-2">
                  <label className="text-sm font-bold text-slate-700">Category</label>
                  <select
                    className="input-field w-full"
                    value={newTicket.category}
                    onChange={(e) => setNewTicket({ ...newTicket, category: e.target.value })}
                  >
                    <option value="Maintenance">Maintenance</option>
                    <option value="IT Support">IT Support</option>
                    <option value="Cleaning">Cleaning</option>
                    <option value="Security">Security</option>
                  </select>
                </div>

                <div className="space-y-2">
                  <label className="text-sm font-bold text-slate-700">Detailed Description</label>
                  <textarea
                    required
                    rows="4"
                    className="input-field w-full resize-none"
                    placeholder="Describe the issue in detail..."
                    value={newTicket.description}
                    onChange={(e) => setNewTicket({ ...newTicket, description: e.target.value })}
                  />
                </div>

                <div className="flex gap-4 pt-6">
                  <button
                    type="button"
                    onClick={() => setShowCreateModal(false)}
                    className="flex-1 rounded-xl border-2 border-slate-200 px-6 py-3 font-bold text-slate-600 transition-all hover:border-slate-300 hover:bg-slate-50"
                  >
                    Cancel
                  </button>
                  <button type="submit" className="btn-primary flex-1">
                    Submit Request
                  </button>
                </div>
              </form>
            </motion.div>
          </div>
        )}
      </AnimatePresence>

      <AnimatePresence>
        {showAssignModal && (
          <div className="fixed inset-0 z-[100] flex items-center justify-center px-4">
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              onClick={() => setShowAssignModal(null)}
              className="absolute inset-0 bg-slate-900/40 backdrop-blur-sm"
            />
            <motion.div
              initial={{ opacity: 0, scale: 0.95 }}
              animate={{ opacity: 1, scale: 1 }}
              exit={{ opacity: 0, scale: 0.95 }}
              className="playful-card relative z-10 w-full max-w-md p-8"
            >
              <h2 className="mb-3 border-b border-slate-100 pb-4 text-2xl font-extrabold text-slate-800">
                {showAssignModal.mode === 'edit' ? 'Reassign Staff' : 'Assign Staff'}
              </h2>
              <div className="mb-5 rounded-2xl border border-slate-100 bg-slate-50 px-4 py-3">
                <p className="mb-1 text-xs font-extrabold uppercase tracking-[0.2em] text-slate-400">Ticket</p>
                <p className="text-sm font-bold text-slate-700">
                  {tickets.find((ticket) => ticket._id === showAssignModal.ticketId)?.title || 'Selected ticket'}
                </p>
              </div>
              <div className="custom-scrollbar max-h-[300px] space-y-3 overflow-y-auto pr-2">
                {staffUsers.length === 0 ? (
                  <p className="rounded-xl border border-dashed border-slate-200 bg-slate-50 py-8 text-center font-medium text-slate-500">
                    No staff members found
                  </p>
                ) : (
                  staffUsers.map((staff) => (
                    <button
                      key={staff._id}
                      onClick={() => handleAssign(staff)}
                      className="group flex w-full items-center justify-between rounded-2xl border-2 border-slate-100 bg-white p-4 transition-all hover:border-playful-green hover:bg-slate-50 hover:shadow-md"
                    >
                      <div className="flex items-center gap-4">
                        <div className="flex h-12 w-12 items-center justify-center rounded-xl bg-slate-100 text-slate-500 shadow-sm transition-all group-hover:bg-playful-greenlight group-hover:text-playful-green">
                          <UserIcon size={20} />
                        </div>
                        <div className="text-left">
                          <p className="text-base font-bold text-slate-800 group-hover:text-playful-green">{staff.name}</p>
                          <p className="text-sm font-medium text-slate-500">{staff.email}</p>
                        </div>
                      </div>
                      <ChevronRight size={20} className="text-slate-300 group-hover:text-playful-green" />
                    </button>
                  ))
                )}
              </div>
              <button
                onClick={() => setShowAssignModal(null)}
                className="mt-6 w-full rounded-xl border-2 border-slate-200 py-3 font-bold text-slate-600 transition-all hover:border-slate-300 hover:bg-slate-50"
              >
                Cancel
              </button>
            </motion.div>
          </div>
        )}
      </AnimatePresence>

      <AnimatePresence>
        {showFeedbackModal && (
          <div className="fixed inset-0 z-[100] flex items-center justify-center px-4">
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              onClick={() => setShowFeedbackModal(null)}
              className="absolute inset-0 bg-slate-900/40 backdrop-blur-sm"
            />
            <motion.div
              initial={{ opacity: 0, scale: 0.95, y: 20 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              exit={{ opacity: 0, scale: 0.95, y: 20 }}
              className="playful-card relative z-10 w-full max-w-xl p-8"
            >
              <h2 className="mb-3 border-b border-slate-100 pb-4 text-2xl font-extrabold text-slate-800">Share Feedback</h2>
              <div className="mb-5 rounded-2xl border border-slate-100 bg-slate-50 px-4 py-3">
                <p className="mb-1 text-xs font-extrabold uppercase tracking-[0.2em] text-slate-400">Resolved Ticket</p>
                <p className="text-sm font-bold text-slate-700">{showFeedbackModal.title}</p>
              </div>
              <form onSubmit={handleSubmitFeedback} className="space-y-5">
                <div className="space-y-2">
                  <label className="text-sm font-bold text-slate-700">Rating</label>
                  <div className="flex gap-2">
                    {[1, 2, 3, 4, 5].map((star) => (
                      <button
                        key={star}
                        type="button"
                        onClick={() => setFeedbackForm({ ...feedbackForm, rating: star })}
                        className={`flex h-12 w-12 items-center justify-center rounded-2xl border-2 transition-all ${
                          feedbackForm.rating >= star
                            ? 'border-playful-yellow bg-playful-yellowlight text-playful-yellow'
                            : 'border-slate-200 bg-white text-slate-300'
                        }`}
                      >
                        <Star size={20} className={feedbackForm.rating >= star ? 'fill-playful-yellow' : ''} />
                      </button>
                    ))}
                  </div>
                </div>
                <div className="space-y-2">
                  <label className="text-sm font-bold text-slate-700">Comment</label>
                  <textarea
                    required
                    rows="5"
                    maxLength="500"
                    className="input-field w-full resize-none"
                    placeholder="Share how the issue was handled..."
                    value={feedbackForm.comment}
                    onChange={(e) => setFeedbackForm({ ...feedbackForm, comment: e.target.value })}
                  />
                  <p className="text-right text-xs font-semibold text-slate-400">{feedbackForm.comment.length}/500</p>
                </div>
                <div className="flex gap-4 pt-2">
                  {showFeedbackModal.feedback && (
                    <button
                      type="button"
                      onClick={handleDeleteFeedback}
                      className="rounded-xl border-2 border-playful-coral px-6 py-3 font-bold text-playful-coral transition-all hover:bg-playful-coral hover:text-white"
                    >
                      Delete Feedback
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={() => setShowFeedbackModal(null)}
                    className="flex-1 rounded-xl border-2 border-slate-200 px-6 py-3 font-bold text-slate-600 transition-all hover:border-slate-300 hover:bg-slate-50"
                  >
                    Cancel
                  </button>
                  <button type="submit" className="btn-primary flex-1">
                    {showFeedbackModal.feedback ? 'Update Feedback' : 'Submit Feedback'}
                  </button>
                </div>
              </form>
            </motion.div>
          </div>
        )}
      </AnimatePresence>

      <AnimatePresence>
        {toast && (
          <motion.div
            initial={{ opacity: 0, y: 50, scale: 0.9 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: 20, scale: 0.9 }}
            className={`fixed bottom-8 right-8 z-[150] flex items-center gap-3 rounded-2xl px-6 py-4 text-[15px] font-bold shadow-xl ${
              toast.type === 'success' ? 'bg-playful-green text-white' : 'bg-playful-coral text-white'
            }`}
          >
            {toast.type === 'success' ? <CheckCircle2 size={24} /> : <AlertCircle size={24} />}
            {toast.message}
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
};

export default Dashboard;
