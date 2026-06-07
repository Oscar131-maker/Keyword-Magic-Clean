import React, { useState, useEffect } from 'react';
import { MoreVertical, Edit2, Trash2, Clock, CheckCircle, AlertCircle, Sparkles, History } from 'lucide-react';
import { API_BASE } from './config';

export default function Sidebar({ token, onSelectJob, refreshTrigger }) {
  const [jobs, setJobs] = useState([]);
  const [editingId, setEditingId] = useState(null);
  const [editName, setEditName] = useState('');
  const [dropdownOpen, setDropdownOpen] = useState(null);

  const fetchJobs = async () => {
    try {
      const res = await fetch(`${API_BASE}/api/jobs`, {
        headers: { 'Authorization': `Bearer ${token}` }
      });
      if (res.ok) {
        const data = await res.json();
        setJobs(data);
      }
    } catch (e) {
      console.error(e);
    }
  };

  useEffect(() => {
    fetchJobs();
  }, [token, refreshTrigger]);

  const handleRename = async (id) => {
    try {
      const formData = new FormData();
      formData.append('new_name', editName);
      
      const res = await fetch(`${API_BASE}/api/jobs/${id}`, {
        method: 'PUT',
        headers: { 'Authorization': `Bearer ${token}` },
        body: formData
      });
      
      if (res.ok) {
        setEditingId(null);
        fetchJobs();
      }
    } catch (e) {
      console.error(e);
    }
  };

  const handleDelete = async (id) => {
    if (!window.confirm("¿Seguro que deseas eliminar este trabajo del historial?")) return;
    
    try {
      const res = await fetch(`${API_BASE}/api/jobs/${id}`, {
        method: 'DELETE',
        headers: { 'Authorization': `Bearer ${token}` }
      });
      if (res.ok) fetchJobs();
    } catch (e) {
      console.error(e);
    }
  };

  return (
    <div className="sidebar">
      <div className="sidebar-header">
        <div className="sidebar-logo">
          <Sparkles size={16} />
        </div>
        <div>
          <h2>Historial</h2>
          <div className="sidebar-subtitle">Trabajos procesados</div>
        </div>
      </div>
      <div className="history-list">
        {jobs.map(job => (
          <div key={job.id} className="history-item" onClick={() => {if(!editingId && dropdownOpen !== job.id) onSelectJob(job.id)}}>
            <div className="history-item-info">
              {editingId === job.id ? (
                <input 
                  type="text" 
                  value={editName}
                  onChange={(e) => setEditName(e.target.value)}
                  onBlur={() => handleRename(job.id)}
                  onKeyDown={(e) => e.key === 'Enter' && handleRename(job.id)}
                  autoFocus
                  style={{width: '100%', padding: '0.3rem 0.5rem', fontSize: '0.82rem', borderRadius: '6px'}}
                  onClick={(e) => e.stopPropagation()}
                />
              ) : (
                <div className="history-item-title" title={job.name}>{job.name}</div>
              )}
              
              <div className="history-item-status">
                {job.status === 'completed' && <CheckCircle size={11} color="var(--success)"/>}
                {job.status === 'processing' && <Clock size={11} color="var(--primary-light)"/>}
                {job.status === 'failed' && <AlertCircle size={11} color="var(--error)"/>}
                {job.status === 'pending' && <Clock size={11} color="var(--text-muted)"/>}
                <span>{job.status === 'completed' ? 'Completado' : job.status === 'failed' ? 'Fallido' : `${job.progress}%`}</span>
                <span style={{marginLeft: 'auto', fontSize: '0.65rem', opacity: 0.7}}>
                  {new Date(job.created_at).toLocaleDateString()}
                </span>
              </div>
            </div>
            
            <div className="history-actions">
              <button 
                onClick={(e) => { e.stopPropagation(); setDropdownOpen(dropdownOpen === job.id ? null : job.id); }}
                className="btn-icon"
                style={{padding: '0.3rem'}}
              >
                <MoreVertical size={14} />
              </button>
              
              {dropdownOpen === job.id && (
                <div className="dropdown-menu">
                  <div className="dropdown-item" onClick={(e) => {
                    e.stopPropagation();
                    setEditName(job.name);
                    setEditingId(job.id);
                    setDropdownOpen(null);
                  }}>
                    <Edit2 size={12} style={{marginRight: '8px'}}/> Renombrar
                  </div>
                  <div className="dropdown-item danger" onClick={(e) => {
                    e.stopPropagation();
                    setDropdownOpen(null);
                    handleDelete(job.id);
                  }}>
                    <Trash2 size={12} style={{marginRight: '8px'}}/> Eliminar
                  </div>
                </div>
              )}
            </div>
          </div>
        ))}
        {jobs.length === 0 && (
          <div style={{display: 'flex', flexDirection: 'column', alignItems: 'center', marginTop: '3rem', gap: '0.75rem'}}>
            <History size={28} style={{color: 'var(--text-muted)', opacity: 0.4}} />
            <p style={{color: 'var(--text-muted)', fontSize: '0.8rem', textAlign: 'center'}}>
              No hay trabajos previos
            </p>
          </div>
        )}
      </div>
    </div>
  );
}
