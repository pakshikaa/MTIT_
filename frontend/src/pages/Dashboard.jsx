import { useState, useEffect } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { 
  Plus, 
  Search, 
  Filter, 
  Clock, 
  Ticket,
  Users,
  CheckCircle2, 
  AlertCircle, 
  ChevronRight,
  Bell,
  User as UserIcon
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
  const [showAssignModal, setShowAssignModal] = useState(null); // ticketId

  useEffect(() => {
    fetchData();
    if (user.role === 'Admin') fetchStaff();
    const interval = setInterval(fetchData, 5000);
    return () => clearInterval(interval);
  }, []);

  const fetchStaff = async () => {
    try {
      const { data } = await authApi.getAllUsers();
      setStaffUsers(data.filter(u => u.role === 'Staff'));
    } catch (err) {
      console.error('Error fetching staff:', err);
    }
  };

  const handleAssign = async (staff) => {
    try {
      await staffApi.assign({ ticketId: showAssignModal, staffId: staff._id, staffName: staff.name });
      setShowAssignModal(null);
      setToast({ message: `Ticket beautifully assigned to ${staff.name}! ✨`, type: 'success' });
      fetchData();
      setTimeout(() => setToast(null), 4000);
    } catch (err) {
      setToast({ message: 'Failed to assign ticket', type: 'error' });
      setTimeout(() => setToast(null), 4000);
    }
  };

  const fetchData = async () => {
    try {
      const [ticketRes, notifyRes, assignRes] = await Promise.all([
        ticketApi.getAll(),
        notificationApi.getForUser(user._id),
        staffApi.getAllAssignments().catch(() => ({ data: [] }))
      ]);
      
      const assignmentsData = assignRes.data;

      // Filter tickets based on role
      if (user.role === 'Student') {
        // Students see tickets they created
        setTickets(ticketRes.data.filter(t => t.userId === user._id));
      } else if (user.role === 'Staff') {
        // Staff see tickets explicitly assigned to them
        const myAssignedTicketIds = assignmentsData
          .filter(a => a.staffId === user._id)
          .map(a => a.ticketId);
        setTickets(ticketRes.data.filter(t => myAssignedTicketIds.includes(t._id)));
      } else {
        // Admins see all tickets
        setTickets(ticketRes.data);
      }
      setNotifications(notifyRes.data);
      setAssignments(assignmentsData);
    } catch (err) {
      console.error('Error fetching dashboard data:', err);
    } finally {
      setLoading(false);
    }
  };

  const handleCreateTicket = async (e) => {
    e.preventDefault();
    try {
      await ticketApi.create({ ...newTicket, userId: user._id });
      setShowCreateModal(false);
      setNewTicket({ title: '', description: '', category: 'Maintenance' });
      fetchData();
      setToast({ message: 'Ticket successfully created! 🚀', type: 'success' });
      setTimeout(() => setToast(null), 4000);
    } catch (err) {
      setToast({ message: 'Failed to create ticket', type: 'error' });
      setTimeout(() => setToast(null), 4000);
    }
  };

  const handleUpdateStatus = async (ticketId, newStatus) => {
    try {
      await ticketApi.updateStatus(ticketId, newStatus);
      fetchData();
      setToast({ message: `Status updated to ${newStatus}! 🌟`, type: 'success' });
      setTimeout(() => setToast(null), 4000);
    } catch (err) {
      setToast({ message: 'Failed to update status', type: 'error' });
      setTimeout(() => setToast(null), 4000);
    }
  };

  const getStatusColor = (status) => {
    switch (status) {
      case 'Open': return { bg: 'bg-playful-corallight', accent: 'bg-playful-coral' };
      case 'In-Progress': return { bg: 'bg-playful-yellowlight', accent: 'bg-playful-yellow' };
      case 'Resolved': return { bg: 'bg-playful-greenlight', accent: 'bg-playful-green' };
      default: return { bg: 'bg-slate-100', accent: 'bg-slate-400' };
    }
  };

  return (
    <div className="space-y-10 animate-in fade-in duration-500">
      
      {/* Top Header - Playful Aesthetic */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
        <h1 className="text-4xl font-extrabold text-slate-800 tracking-tight">Dashboard</h1>
        <div className="flex items-center gap-4">
          <div className="bg-white rounded-full px-6 py-2.5 shadow-sm text-sm font-bold text-slate-500 flex items-center gap-2">
            <span className="w-2 h-2 rounded-full bg-playful-coral animate-pulse"></span> {tickets.filter(t => t.status === 'Open').length} Alerts
          </div>
          {user.role === 'Student' && (
            <button onClick={() => setShowCreateModal(true)} className="btn-primary flex items-center gap-2 text-sm">
              <Plus size={18} /> New Request
            </button>
          )}
        </div>
      </div>

      {/* Top Main Cards Grid */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-8">
        {/* Left Stats Card - White */}
        <div className="playful-card p-10 flex items-center justify-around text-center">
          <div>
            <h2 className="text-lg font-bold text-slate-600 mb-2">Total Requests</h2>
            <div className="text-6xl font-extrabold text-slate-800">{tickets.length}</div>
          </div>
          <div className="w-px h-24 bg-slate-100"></div>
          <div>
            <h2 className="text-lg font-bold text-slate-600 mb-2">Work Assigned</h2>
            <div className="text-6xl font-extrabold text-slate-800">{tickets.filter(t => t.status !== 'Resolved').length}</div>
          </div>
        </div>

        {/* Right 3 Colorful Cards */}
        <div className="flex rounded-[2.5rem] overflow-hidden shadow-sm h-[200px]">
          <div className="flex-1 bg-playful-green p-6 text-white flex flex-col justify-center relative">
             <div className="absolute top-4 right-4 w-8 h-8 rounded-full bg-white/20 flex items-center justify-center"><CheckCircle2 size={16} /></div>
             <div className="text-5xl font-extrabold mb-2">{tickets.filter(t => t.status === 'Resolved').length}</div>
             <div className="text-sm font-bold opacity-90 leading-tight">Resolved<br/>Tickets</div>
          </div>
          <div className="flex-1 bg-playful-yellow p-6 text-white flex flex-col justify-center relative">
             <div className="absolute top-4 right-4 w-8 h-8 rounded-full bg-white/20 flex items-center justify-center"><Clock size={16} /></div>
             <div className="text-5xl font-extrabold mb-2">{tickets.filter(t => t.status === 'In-Progress').length}</div>
             <div className="text-sm font-bold opacity-90 leading-tight">In-Progress<br/>Tickets</div>
          </div>
          <div className="flex-1 bg-playful-coral p-6 text-white flex flex-col justify-center relative">
             <div className="absolute top-4 right-4 w-8 h-8 rounded-full bg-white/20 flex items-center justify-center"><AlertCircle size={16} /></div>
             <div className="text-5xl font-extrabold mb-2">{tickets.filter(t => t.status === 'Open').length}</div>
             <div className="text-sm font-bold opacity-90 leading-tight">Open<br/>Tickets</div>
          </div>
        </div>
      </div>

      {/* Bottom Area: Ticket List & Notifications */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
        
        {/* Ticket List (Takes up left 2 columns) */}
        <div className="lg:col-span-2 space-y-4">
          <h2 className="text-2xl font-bold text-slate-800 px-2 mb-4">Service Requests</h2>
          
          <div className="playful-card p-8">
            <div className="flex text-sm text-slate-400 font-bold px-4 pb-4 border-b border-slate-100 mb-6 uppercase tracking-wider">
               <div className="w-1/3">Title & Request</div>
               <div className="w-1/4">Category</div>
               <div className="w-1/4">Status Tracker</div>
               <div className="flex-1 text-center">Actions</div>
            </div>

            {loading ? (
              <div className="flex justify-center py-10"><div className="animate-spin rounded-full h-8 w-8 border-b-2 border-slate-800"></div></div>
            ) : tickets.length === 0 ? (
              <div className="text-center py-12 text-slate-400 font-bold">No tickets found.</div>
            ) : (
              <div className="space-y-4">
                {tickets.map(ticket => {
                   const { bg, accent } = getStatusColor(ticket.status);
                   return (
                     <motion.div layout key={ticket._id} className={`rounded-[2rem] p-4 flex items-center gap-4 ${bg} transition-all hover:scale-[1.01]`}>
                       
                       <div className="w-1/3 flex items-center gap-4 px-2">
                          <div className="w-12 h-12 bg-white/60 rounded-2xl flex items-center justify-center shadow-sm text-slate-500 shrink-0">
                            <Ticket size={24}/>
                          </div>
                          <div>
                            <h3 className="font-bold text-slate-800 text-[15px] leading-tight line-clamp-1">{ticket.title}</h3>
                            <p className="text-xs text-slate-600 font-semibold line-clamp-1 mt-0.5">#{ticket._id.slice(-6)}</p>
                          </div>
                       </div>
                       
                       <div className="w-1/4">
                          <p className="font-bold text-slate-700 text-sm">{ticket.category}</p>
                          {(() => {
                            const assignment = assignments.find(a => a.ticketId === ticket._id);
                            if (assignment) {
                              const displayStaffName = assignment.staffName || staffUsers.find(s => s._id === assignment.staffId)?.name || 'Unknown Staff';
                              return (
                                <div className="flex items-center gap-1.5 mt-1.5 text-[11px] font-extrabold text-slate-500 tracking-wide uppercase">
                                  <UserIcon size={12} className="text-playful-green" /> {displayStaffName}
                                </div>
                              );
                            }
                            return null;
                          })()}
                       </div>
                       
                       <div className="w-1/4">
                           <div className="flex items-center">
                             <div className={`${accent} text-white font-bold px-4 py-2 rounded-l-2xl shadow-sm text-[11px] uppercase tracking-wide min-w-[100px] text-center`}>{ticket.status}</div>
                             <div className="bg-white/80 px-6 py-4 rounded-r-2xl shadow-sm"></div>
                           </div>
                       </div>
                       
                       <div className="flex-1 flex justify-center items-center gap-2">
                          {user.role === 'Admin' && ticket.status === 'Open' ? (
                             <button onClick={() => setShowAssignModal(ticket._id)} className="w-10 h-10 rounded-full bg-white shadow-sm flex items-center justify-center text-slate-600 hover:text-white hover:bg-slate-800 transition-colors">
                               <Users size={16} />
                             </button>
                          ) : user.role !== 'Student' ? (
                            <select 
                              className="bg-white border-2 border-transparent focus:border-slate-300 rounded-xl px-2 py-1 text-xs font-bold text-slate-700 shadow-sm outline-none"
                              value={ticket.status}
                              onChange={(e) => handleUpdateStatus(ticket._id, e.target.value)}
                            >
                              <option value="Open">Open</option>
                              <option value="In-Progress">In-Progress</option>
                              <option value="Resolved">Resolved</option>
                              <option value="Closed">Closed</option>
                            </select>
                          ) : (
                             <div className="w-10 h-10 rounded-full bg-white/50 flex items-center justify-center text-slate-400">
                               <CheckCircle2 size={16} />
                             </div>
                          )}
                       </div>
                     </motion.div>
                   )
                })}
              </div>
            )}
          </div>
        </div>

        {/* Notifications Sidebar */}
        <div>
          <h2 className="text-2xl font-bold text-slate-800 px-2 mb-4">Updates</h2>
          <div className="playful-card p-8">
            <div className="space-y-4 max-h-[500px] overflow-y-auto pr-2 custom-scrollbar">
              {notifications.length === 0 ? (
                <p className="text-slate-400 font-bold text-center py-8">No new updates</p>
              ) : (
                notifications.map((notif) => (
                  <div key={notif._id} className="p-4 bg-slate-50 rounded-2xl border border-slate-100 hover:border-slate-300 transition-colors">
                    <p className="text-sm font-bold text-slate-700 leading-snug">{notif.message}</p>
                    <span className="text-xs text-slate-400 mt-2 flex items-center gap-1 font-semibold">
                      <Clock size={12}/> {new Date(notif.createdAt).toLocaleTimeString([], {hour: '2-digit', minute:'2-digit'})}
                    </span>
                  </div>
                ))
              )}
            </div>
          </div>
        </div>
      </div>

      {/* Create Ticket Modal */}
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
              className="playful-card w-full max-w-lg p-8 relative z-10"
            >
              <h2 className="text-2xl font-extrabold text-slate-800 mb-6 border-b border-slate-100 pb-4">Create New Request</h2>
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
                    className="flex-1 px-6 py-3 rounded-xl border-2 border-slate-200 text-slate-600 font-bold hover:bg-slate-50 hover:border-slate-300 transition-all"
                  >
                    Cancel
                  </button>
                  <button 
                    type="submit"
                    className="flex-1 btn-primary"
                  >
                    Submit Request
                  </button>
                </div>
              </form>
            </motion.div>
          </div>
        )}
      </AnimatePresence>
      {/* Staff Assignment Modal */}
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
              className="playful-card w-full max-w-md p-8 relative z-10"
            >
              <h2 className="text-2xl font-extrabold text-slate-800 mb-6 border-b border-slate-100 pb-4">Assign Staff</h2>
              <div className="space-y-3 max-h-[300px] overflow-y-auto pr-2 custom-scrollbar">
                {staffUsers.length === 0 ? (
                  <p className="text-slate-500 font-medium text-center py-8 bg-slate-50 rounded-xl border border-dashed border-slate-200">No staff members found</p>
                ) : (
                  staffUsers.map((staff) => (
                    <button
                      key={staff._id}
                      onClick={() => handleAssign(staff)}
                      className="w-full flex items-center justify-between p-4 bg-white hover:bg-slate-50 rounded-2xl border-2 border-slate-100 hover:border-playful-green hover:shadow-md transition-all group"
                    >
                      <div className="flex items-center gap-4">
                        <div className="w-12 h-12 bg-slate-100 rounded-xl flex items-center justify-center text-slate-500 group-hover:bg-playful-greenlight group-hover:text-playful-green transition-all shadow-sm">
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
                className="w-full mt-6 py-3 rounded-xl border-2 border-slate-200 text-slate-600 font-bold hover:bg-slate-50 hover:border-slate-300 transition-all"
              >
                Cancel
              </button>
            </motion.div>
          </div>
        )}
      </AnimatePresence>

      {/* Global Toast Notification */}
      <AnimatePresence>
        {toast && (
          <motion.div 
            initial={{ opacity: 0, y: 50, scale: 0.9 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: 20, scale: 0.9 }}
            className={`fixed bottom-8 right-8 z-[150] px-6 py-4 rounded-2xl shadow-xl flex items-center gap-3 font-bold text-[15px] ${toast.type === 'success' ? 'bg-playful-green text-white' : 'bg-playful-coral text-white'}`}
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
