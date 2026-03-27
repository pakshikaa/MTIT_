import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { motion } from 'framer-motion';
import { UserPlus, Mail, Lock, User, Briefcase } from 'lucide-react';
import { authApi } from '../services/api';

const Register = () => {
  const navigate = useNavigate();
  const [formData, setFormData] = useState({ name: '', email: '', password: '', role: 'Student' });
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  const handleSubmit = async (e) => {
    e.preventDefault();
    setLoading(true);
    setError('');
    try {
      await authApi.register(formData);
      navigate('/login');
    } catch (err) {
      setError(err.response?.data?.error || 'Registration failed');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen flex bg-[#F4F7FC]">
      {/* Left Panel - Form */}
      <div className="w-full lg:w-1/2 flex flex-col items-center justify-center p-8 sm:p-16 relative overflow-y-auto">
        <div className="w-full max-w-md py-4">
          <motion.div 
            initial={{ opacity: 0, x: -20 }}
            animate={{ opacity: 1, x: 0 }}
            className="playful-card p-10 relative overflow-hidden"
          >
            <div className="absolute top-0 left-0 w-full h-3 bg-playful-yellow"></div>
            
            <div className="text-center mb-8">
              <div className="inline-flex items-center justify-center w-16 h-16 bg-playful-yellowlight rounded-2xl mb-5 shadow-sm">
                <UserPlus className="text-playful-yellow w-8 h-8" />
              </div>
              <h1 className="text-3xl font-extrabold text-slate-800 mb-2 tracking-tight">Create Account</h1>
              <p className="text-slate-500 font-medium">Join the Smart Campus community</p>
            </div>

            <form onSubmit={handleSubmit} className="space-y-5">
              <div className="space-y-2">
                <label className="text-sm font-bold text-slate-700">Full Name</label>
                <div className="relative">
                  <User className="absolute left-4 top-1/2 -translate-y-1/2 text-slate-400 w-5 h-5 pointer-events-none" />
                  <input 
                    type="text"
                    required
                    className="input-field w-full pl-12"
                    placeholder="John Doe"
                    value={formData.name}
                    onChange={(e) => setFormData({ ...formData, name: e.target.value })}
                  />
                </div>
              </div>

              <div className="space-y-2">
                <label className="text-sm font-bold text-slate-700">Email Address</label>
                <div className="relative">
                  <Mail className="absolute left-4 top-1/2 -translate-y-1/2 text-slate-400 w-5 h-5 pointer-events-none" />
                  <input 
                    type="email"
                    required
                    className="input-field w-full pl-12"
                    placeholder="name@sliit.lk"
                    value={formData.email}
                    onChange={(e) => setFormData({ ...formData, email: e.target.value })}
                  />
                </div>
              </div>

              <div className="grid grid-cols-2 gap-4">
                <div className="space-y-2">
                  <label className="text-sm font-bold text-slate-700">Password</label>
                  <div className="relative">
                    <Lock className="absolute left-4 top-1/2 -translate-y-1/2 text-slate-400 w-5 h-5 pointer-events-none" />
                    <input 
                      type="password"
                      required
                      className="input-field w-full pl-12"
                      placeholder="••••••••"
                      value={formData.password}
                      onChange={(e) => setFormData({ ...formData, password: e.target.value })}
                    />
                  </div>
                </div>

                <div className="space-y-2">
                  <label className="text-sm font-bold text-slate-700">Role</label>
                  <div className="relative">
                    <Briefcase className="absolute left-4 top-1/2 -translate-y-1/2 text-slate-400 w-5 h-5 pointer-events-none" />
                    <select 
                      className="input-field w-full pl-12 appearance-none h-[46px]"
                      value={formData.role}
                      onChange={(e) => setFormData({ ...formData, role: e.target.value })}
                    >
                      <option value="Student">Student</option>
                      <option value="Staff">Staff</option>
                      <option value="Admin">Admin</option>
                    </select>
                  </div>
                </div>
              </div>

              {error && <p className="text-red-500 text-sm font-medium bg-red-50 border border-red-100 p-3 rounded-lg text-center">{error}</p>}

              <button 
                type="submit" 
                disabled={loading}
                className="btn-primary w-full py-3.5 mt-2 text-lg text-white"
              >
                {loading ? 'Creating Account...' : 'Get Started'}
              </button>
            </form>

            <p className="text-center mt-8 text-slate-500 text-sm font-medium">
              Already have an account? {' '}
              <Link to="/login" className="text-playful-coral hover:text-playful-green font-extrabold transition-colors">Sign in</Link>
            </p>
          </motion.div>
        </div>
      </div>

      {/* Right Panel - Vibrant Image Splash */}
      <div className="hidden lg:flex lg:w-1/2 relative overflow-hidden bg-playful-yellow">
        <img 
          src="https://images.unsplash.com/photo-1523050854058-8df90110c9f1?auto=format&fit=crop&q=80&w=1470" 
          alt="Students" 
          className="absolute inset-0 w-full h-full object-cover mix-blend-overlay opacity-80"
        />
        <div className="absolute inset-0 bg-gradient-to-t from-playful-yellow/90 to-transparent"></div>
        <div className="relative z-10 flex flex-col justify-end p-16 h-full text-slate-800">
          <motion.div initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.2 }}>
             <h2 className="text-5xl font-extrabold mb-6 tracking-tight leading-tight">Join the<br />Community.</h2>
             <p className="text-xl font-bold opacity-80 max-w-md leading-relaxed">Connect, report, and engage with campus services instantly.</p>
          </motion.div>
        </div>
      </div>
    </div>
  );
};

export default Register;
