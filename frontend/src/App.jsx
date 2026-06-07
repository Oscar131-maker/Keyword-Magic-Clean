import React, { useState, useEffect, useRef } from 'react';
import { UploadCloud, CheckCircle, AlertCircle, Loader2, Download, LogOut, ArrowLeft, Sparkles, Zap, FileText } from 'lucide-react';
import Sidebar from './Sidebar';
import Login from './Login';
import { API_BASE } from './config';
import './index.css';

function App() {
  const [token, setToken] = useState(localStorage.getItem('token'));
  
  const [file, setFile] = useState(null);
  const [isDragging, setIsDragging] = useState(false);
  const [status, setStatus] = useState('idle'); // idle, uploading, processing, completed, error
  const [jobId, setJobId] = useState(null);
  const [progress, setProgress] = useState(0);
  const [message, setMessage] = useState('');
  const [error, setError] = useState(null);
  
  // Test Mode
  const [testMode, setTestMode] = useState(false);
  const [testSize, setTestSize] = useState(50);
  
  // History reload trigger
  const [refreshHistory, setRefreshHistory] = useState(0);

  const [formData, setFormData] = useState({
    business_name: '',
    website: '',
    value_proposition: '',
    services_offered: '',
    services_not_offered: '',
    buyer_persona: '',
    competitors: '',
    exclusion_terms: '',
    aditional_instruccions: ''
  });

  const fileInputRef = useRef(null);

  useEffect(() => {
    let interval;
    if (status === 'processing' && jobId && token) {
      interval = setInterval(async () => {
        try {
          const res = await fetch(`${API_BASE}/api/status/${jobId}`, {
            headers: { 'Authorization': `Bearer ${token}` }
          });
          if (res.ok) {
            const data = await res.json();
            setProgress(data.progress);
            setMessage(data.message);
            
            if (data.status === 'completed') {
              setStatus('completed');
              setRefreshHistory(prev => prev + 1);
              clearInterval(interval);
            } else if (data.status === 'failed') {
              setStatus('error');
              setError(data.error || 'Ocurrió un error en el procesamiento.');
              setRefreshHistory(prev => prev + 1);
              clearInterval(interval);
            }
          }
        } catch (err) {
          console.error("Error fetching status:", err);
        }
      }, 2000);
    }
    return () => clearInterval(interval);
  }, [status, jobId, token]);

  const handleDragOver = (e) => {
    e.preventDefault();
    setIsDragging(true);
  };

  const handleDragLeave = () => {
    setIsDragging(false);
  };

  const handleDrop = (e) => {
    e.preventDefault();
    setIsDragging(false);
    if (e.dataTransfer.files && e.dataTransfer.files[0]) {
      setFile(e.dataTransfer.files[0]);
    }
  };

  const handleFileChange = (e) => {
    if (e.target.files && e.target.files[0]) {
      setFile(e.target.files[0]);
    }
  };

  const handleInputChange = (e) => {
    const { name, value } = e.target;
    setFormData(prev => ({ ...prev, [name]: value }));
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!file) {
      setError("Por favor sube un archivo Excel o CSV.");
      return;
    }

    setStatus('uploading');
    setError(null);

    const submitData = new FormData();
    submitData.append('file', file);
    submitData.append('test_mode', testMode);
    submitData.append('test_size', testSize);
    
    Object.keys(formData).forEach(key => {
      submitData.append(key, formData[key]);
    });

    try {
      const res = await fetch(`${API_BASE}/api/process`, {
        method: 'POST',
        headers: {
          'Authorization': `Bearer ${token}`
        },
        body: submitData
      });
      
      if (!res.ok) {
        if (res.status === 401) handleLogout();
        throw new Error("Error al iniciar el proceso");
      }
      
      const data = await res.json();
      setJobId(data.job_id);
      setStatus('processing');
      setRefreshHistory(prev => prev + 1);
    } catch (err) {
      setStatus('error');
      setError(err.message);
    }
  };

  const handleDownload = (idToDownload = jobId) => {
    window.open(`${API_BASE}/api/download/${idToDownload}?token=${token}`, '_blank');
  };

  const handleLogout = () => {
    localStorage.removeItem('token');
    setToken(null);
  };
  
  const loadJobFromHistory = async (id) => {
    try {
      const res = await fetch(`${API_BASE}/api/status/${id}`, {
        headers: { 'Authorization': `Bearer ${token}` }
      });
      if (res.ok) {
        const data = await res.json();
        setJobId(data.job_id);
        setProgress(data.progress);
        setMessage(data.message);
        setStatus(data.status === 'pending' ? 'processing' : data.status);
        if (data.error) setError(data.error);
      }
    } catch (e) {
      console.error(e);
    }
  };

  if (!token) {
    return <Login onLogin={setToken} />;
  }

  return (
    <div className="app-layout">
      <Sidebar token={token} onSelectJob={loadJobFromHistory} refreshTrigger={refreshHistory} />
      
      <div className="main-content with-sidebar">
        <div style={{display: 'flex', justifyContent: 'flex-end', marginBottom: '0.5rem'}}>
          <button onClick={handleLogout} className="logout-btn">
            <LogOut size={14} /> Cerrar Sesión
          </button>
        </div>

        <header>
          <div className="header-badge">
            <Zap size={12} /> Powered by Gemini AI
          </div>
          <h1>Keyword Magic Clean</h1>
          <p className="subtitle">
            Filtra, limpia y clasifica miles de keywords SEO automáticamente con Inteligencia Artificial.
          </p>
        </header>

        {status === 'idle' || status === 'error' ? (
          <form onSubmit={handleSubmit}>
            <div className="glass-panel">
              <div className="section-label">Contexto del Negocio</div>
              <div className="form-grid">
                <div className="form-group">
                  <label htmlFor="business_name">Nombre del Negocio</label>
                  <input id="business_name" type="text" name="business_name" value={formData.business_name} onChange={handleInputChange} placeholder="Ej. TechSolutions Inc." required />
                </div>
                <div className="form-group">
                  <label htmlFor="website">Sitio Web</label>
                  <input id="website" type="text" name="website" value={formData.website} onChange={handleInputChange} placeholder="Ej. https://techsolutions.com" />
                </div>
                <div className="form-group full-width">
                  <label htmlFor="value_proposition">Propuesta de Valor</label>
                  <input id="value_proposition" type="text" name="value_proposition" value={formData.value_proposition} onChange={handleInputChange} placeholder="Ej. Soluciones de software B2B para automatización contable" required />
                </div>
                <div className="form-group">
                  <label htmlFor="services_offered">Servicios/Productos que SÍ ofrezco</label>
                  <textarea id="services_offered" name="services_offered" value={formData.services_offered} onChange={handleInputChange} placeholder="Ej. Software en la nube, consultoría de implementación..." required />
                </div>
                <div className="form-group">
                  <label htmlFor="services_not_offered">Servicios/Productos que NO ofrezco</label>
                  <textarea id="services_not_offered" name="services_not_offered" value={formData.services_not_offered} onChange={handleInputChange} placeholder="Ej. Cursos, plantillas de Excel, versiones gratuitas..." required />
                </div>
                <div className="form-group">
                  <label htmlFor="buyer_persona">Tipo de Cliente (Buyer Persona)</label>
                  <input id="buyer_persona" type="text" name="buyer_persona" value={formData.buyer_persona} onChange={handleInputChange} placeholder="Ej. Directores financieros B2B, empresas +50 empleados" required />
                </div>
                <div className="form-group">
                  <label htmlFor="competitors">Competidores a excluir</label>
                  <input id="competitors" type="text" name="competitors" value={formData.competitors} onChange={handleInputChange} placeholder="Ej. Marca A, Marca B" />
                </div>
                <div className="form-group full-width">
                  <label htmlFor="exclusion_terms">Términos de exclusión (Filtro de Basura)</label>
                  <textarea id="exclusion_terms" name="exclusion_terms" value={formData.exclusion_terms} onChange={handleInputChange} placeholder="Ej. gratis, barato, casero, para estudiantes, pdf, crack..." required />
                </div>
                <div className="form-group full-width">
                  <label htmlFor="aditional_instruccions">
                    Instrucciones adicionales <span className="optional-tag">(opcional)</span>
                  </label>
                  <textarea 
                    id="aditional_instruccions" 
                    name="aditional_instruccions" 
                    value={formData.aditional_instruccions} 
                    onChange={handleInputChange} 
                    placeholder="Ej. Prioriza keywords con intención local, excluye todo lo relacionado con B2C, mantén keywords de long-tail con más de 4 palabras..." 
                    style={{minHeight: '90px'}}
                  />
                </div>
              </div>
            </div>

            <div className="test-mode-toggle">
              <div>
                <label className="switch">
                  <input type="checkbox" checked={testMode} onChange={(e) => setTestMode(e.target.checked)} />
                  <span className="slider"></span>
                </label>
              </div>
              <div style={{flex: 1}}>
                <strong style={{display: 'block', fontSize: '0.875rem', color: 'var(--text-primary)'}}>Modo de Prueba</strong>
                <span style={{fontSize: '0.75rem', color: 'var(--text-muted)'}}>Procesa una muestra aleatoria para verificar precisión sin gastar créditos.</span>
              </div>
              {testMode && (
                <div style={{width: '130px'}}>
                  <select value={testSize} onChange={(e) => setTestSize(Number(e.target.value))} style={{width: '100%'}}>
                    <option value={50}>50 Keywords</option>
                    <option value={100}>100 Keywords</option>
                    <option value={200}>200 Keywords</option>
                  </select>
                </div>
              )}
            </div>

            <div className="glass-panel">
              <div className="section-label">Archivo de Keywords</div>
              <div 
                className={`dropzone ${isDragging ? 'active' : ''} ${file ? 'has-file' : ''}`}
                onDragOver={handleDragOver}
                onDragLeave={handleDragLeave}
                onDrop={handleDrop}
                onClick={() => fileInputRef.current.click()}
              >
                <input 
                  type="file" 
                  ref={fileInputRef} 
                  onChange={handleFileChange} 
                  accept=".xlsx, .csv" 
                  style={{ display: 'none' }} 
                />
                {file ? (
                  <>
                    <FileText size={40} className="dropzone-icon" style={{color: 'var(--success)'}} />
                    <div className="dropzone-text">{file.name}</div>
                    <div className="dropzone-hint">Haz clic para cambiar el archivo</div>
                  </>
                ) : (
                  <>
                    <UploadCloud size={40} className="dropzone-icon" />
                    <div className="dropzone-text">Arrastra y suelta tu Excel/CSV aquí</div>
                    <div className="dropzone-hint">o haz clic para explorar tus archivos</div>
                  </>
                )}
              </div>
            </div>

            {error && <div className="error-message"><AlertCircle size={16} /> {error}</div>}

            <button type="submit" className="btn-primary" disabled={!file}>
              <Sparkles size={18} />
              Iniciar Limpieza Mágica {testMode ? '(Prueba)' : ''}
            </button>
          </form>
        ) : status === 'completed' ? (
          <div className="glass-panel success-container animate-in">
            <CheckCircle size={56} className="success-icon" />
            <h2 style={{fontSize: '1.5rem', fontWeight: 700, marginBottom: '0.5rem'}}>¡Análisis Completado!</h2>
            <p className="progress-message" style={{margin: '0.75rem 0 0', maxWidth: '400px', marginInline: 'auto'}}>
              Tus keywords han sido procesadas, limpiadas y categorizadas por intención de búsqueda.
            </p>
            <button onClick={() => handleDownload()} className="btn-primary" style={{maxWidth: '320px', margin: '2rem auto 0'}}>
              <Download size={18} />
              Descargar Excel Final
            </button>
            <button onClick={() => {setStatus('idle'); setFile(null); setJobId(null);}} className="btn-secondary" style={{maxWidth: '320px', margin: '0.75rem auto 0'}}>
              <ArrowLeft size={15} /> Procesar otro archivo
            </button>
          </div>
        ) : (
          <div className="glass-panel progress-container animate-in">
            <Loader2 size={44} className="dropzone-icon" style={{animation: 'spin 1.5s linear infinite'}} />
            <div className="progress-status">
              {status === 'uploading' ? 'Subiendo archivo...' : 'Procesando Keywords...'}
            </div>
            <div className="progress-bar-bg">
              <div className="progress-bar-fill" style={{ width: `${progress}%` }}></div>
            </div>
            <div className="progress-message">{message || 'Iniciando conexión con Gemini AI...'} ({progress}%)</div>
            <button 
              onClick={() => {setStatus('idle'); setFile(null); setJobId(null);}} 
              className="btn-icon" 
              style={{margin: '1.5rem auto 0'}}
            >
              <ArrowLeft size={14} /> Minimizar y continuar en segundo plano
            </button>
          </div>
        )}
      </div>
    </div>
  );
}

export default App;
