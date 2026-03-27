import { useState } from 'react';
import { Link } from 'react-router-dom';
import { motion } from 'framer-motion';
import { LogIn, Mail, Lock, UserPlus } from 'lucide-react';
import { authApi } from '../services/api';

const Login = ({ setUser }) => {
  const [formData, setFormData] = useState({ email: '', password: '' });
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  const handleSubmit = async (e) => {
    e.preventDefault();
    setLoading(true);
    setError('');
    try {
      const { data } = await authApi.login(formData);
      localStorage.setItem('user', JSON.stringify(data.user));
      setUser(data.user);
    } catch (err) {
      setError(err.response?.data?.message || 'Login failed');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="max-w-md mx-auto mt-16 px-4">
      <motion.div 
        initial={{ opacity: 0, y: 20 }}
        animate={{ opacity: 1, y: 0 }}
        className="playful-card p-10 relative overflow-hidden"
      >
        <div className="absolute top-0 left-0 w-full h-3 bg-playful-green"></div>
        
        <div className="text-center mb-8">
          <div className="inline-flex items-center justify-center w-16 h-16 bg-playful-greenlight rounded-2xl mb-5 shadow-sm">
            <LogIn className="text-playful-green w-8 h-8" />
          </div>
          <h1 className="text-3xl font-extrabold text-slate-800 mb-2 tracking-tight">Welcome Back</h1>
          <p className="text-slate-500 font-medium">Log in to manage your campus requests</p>
        </div>

        <form onSubmit={handleSubmit} className="space-y-5">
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

          {error && <p className="text-red-500 text-sm font-medium bg-red-50 border border-red-100 p-3 rounded-lg text-center">{error}</p>}

          <button 
            type="submit" 
            disabled={loading}
            className="btn-primary w-full flex items-center justify-center gap-2 py-3.5 mt-2 text-lg"
          >
            {loading ? 'Authenticating...' : 'Sign In securely'}
          </button>
        </form>

        <p className="text-center mt-8 text-slate-500 text-sm font-medium">
          Don't have an account? {' '}
          <Link to="/register" className="text-playful-coral hover:text-playful-green font-extrabold transition-colors">Create one</Link>
        </p>
      </motion.div>
    </div>
  );
};

export default Login;
