import { Link } from 'react-router-dom';
import { LogOut, LayoutDashboard, Ticket, Users, Bell } from 'lucide-react';

const Navbar = ({ user, onLogout }) => {
  return (
    <nav className="playful-card sticky top-0 z-50 px-6 py-4 mb-8 mx-4 mt-4">
      <div className="flex items-center justify-between">
        <Link to="/" className="flex items-center gap-2 group">
          <div className="w-10 h-10 bg-playful-green rounded-xl flex items-center justify-center shadow-md group-hover:scale-105 transition-all">
            <Ticket className="text-white w-5 h-5" />
          </div>
          <span className="text-2xl font-extrabold text-slate-800 tracking-tight">SmartCampus</span>
        </Link>

        <div className="flex items-center gap-6">
          <Link to="/" className="flex items-center gap-2 text-slate-500 hover:text-playful-green font-bold transition-colors">
            <LayoutDashboard size={20} />
            <span className="hidden sm:inline">Dashboard</span>
          </Link>
          
          <div className="flex items-center gap-4 pl-6 border-l border-slate-200">
            <div className="flex flex-col items-end">
              <span className="text-sm font-bold text-slate-800">{user.name}</span>
              <span className="text-xs font-bold text-playful-coral uppercase tracking-wide">{user.role}</span>
            </div>
            <button 
              onClick={onLogout}
              className="p-2.5 text-slate-400 border border-slate-100 hover:border-red-200 hover:text-red-500 hover:bg-red-50 rounded-xl transition-all shadow-sm"
              title="Logout"
            >
              <LogOut size={18} />
            </button>
          </div>
        </div>
      </div>
    </nav>
  );
};

export default Navbar;
