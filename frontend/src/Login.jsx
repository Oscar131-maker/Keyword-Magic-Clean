import React, { useState } from 'react';
import { Eye, EyeOff, Loader2, Sparkles, AlertCircle } from 'lucide-react';
import { API_BASE } from './config';

export default function Login({ onLogin }) {
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);

  const handleSubmit = async (e) => {
    e.preventDefault();
    setLoading(true);
    setError('');

    const formData = new URLSearchParams();
    formData.append('username', username);
    formData.append('password', password);

    try {
      const res = await fetch(`${API_BASE}/api/login`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/x-www-form-urlencoded',
        },
        body: formData.toString()
      });

      if (!res.ok) {
        throw new Error('Credenciales incorrectas');
      }

      const data = await res.json();
      localStorage.setItem('token', data.access_token);
      onLogin(data.access_token);
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="login-container">
      <div className="login-box">
        <div className="login-logo">
          <Sparkles size={28} />
        </div>
        <h2>Keyword Magic Clean</h2>
        <p className="login-subtitle">Ingresa tus credenciales para continuar</p>
        <form onSubmit={handleSubmit} style={{display: 'flex', flexDirection: 'column', gap: '1.15rem'}}>
          <div className="form-group">
            <label htmlFor="login-user">Usuario</label>
            <input 
              id="login-user"
              type="text" 
              value={username} 
              onChange={e => setUsername(e.target.value)} 
              autoComplete="username"
              placeholder="Tu nombre de usuario"
              required 
            />
          </div>
          <div className="form-group">
            <label htmlFor="login-pass">Contraseña</label>
            <div style={{position: 'relative'}}>
              <input 
                id="login-pass"
                type={showPassword ? 'text' : 'password'} 
                value={password} 
                onChange={e => setPassword(e.target.value)} 
                autoComplete="current-password"
                placeholder="Tu contraseña"
                style={{width: '100%', paddingRight: '2.75rem'}}
                required 
              />
              <button 
                type="button"
                onClick={() => setShowPassword(!showPassword)}
                aria-label={showPassword ? 'Ocultar contraseña' : 'Mostrar contraseña'}
                style={{
                  position: 'absolute', right: '0.75rem', top: '50%', transform: 'translateY(-50%)',
                  background: 'none', border: 'none', color: 'var(--text-muted)', cursor: 'pointer',
                  padding: '0.25rem', borderRadius: '4px', display: 'flex'
                }}
              >
                {showPassword ? <EyeOff size={16} /> : <Eye size={16} />}
              </button>
            </div>
          </div>
          {error && (
            <div className="error-message" style={{marginTop: '0'}}>
              <AlertCircle size={16} /> {error}
            </div>
          )}
          <button type="submit" className="btn-primary" disabled={loading} style={{marginTop: '0.75rem'}}>
            {loading ? <><Loader2 size={18} style={{animation: 'spin 1s linear infinite'}} /> Verificando...</> : 'Iniciar Sesión'}
          </button>
        </form>
      </div>
    </div>
  );
}
