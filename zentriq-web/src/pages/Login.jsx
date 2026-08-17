import { useState, useEffect, useCallback } from 'react';
import { useNavigate, Link } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import { TrendingUp, Eye, EyeOff, Settings, Wifi, WifiOff, RefreshCw } from 'lucide-react';
import Modal from '../components/ui/Modal';
import { setApiBaseUrl, getCurrentApiUrl } from '../api/axios';
import toast from 'react-hot-toast';
import styles from '../components/ui/FormPages.module.css';

export default function Login() {
  const { login } = useAuth();
  const navigate = useNavigate();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [showPassword, setShowPassword] = useState(false);

  // Estados para configuração de rede
  const [modalOpen, setModalOpen] = useState(false);
  const [apiUrl, setApiUrl] = useState(getCurrentApiUrl());
  const [status, setStatus] = useState(null); // 'ok', 'error', null
  const [checking, setChecking] = useState(false);
  const DEFAULT_URL = 'http://localhost:3001/api';

  const testConnection = useCallback(async (url) => {
    setChecking(true);
    setStatus(null);
    try {
      const res = await fetch(url.replace(/\/api\/?$/, '/api/health'), {
        method: 'GET',
        headers: {
          'Bypass-Tunnel-Reminder': 'true'
        },
        signal: AbortSignal.timeout(5000),
      });
      setStatus(res.ok ? 'ok' : 'error');
    } catch {
      setStatus('error');
    } finally {
      setChecking(false);
    }
  }, []);

  const handleOpenModal = () => {
    const current = getCurrentApiUrl();
    setApiUrl(current);
    setModalOpen(true);
    testConnection(current);
  };

  const handleSaveNetwork = () => {
    const trimmed = apiUrl.trim();
    if (!trimmed) {
      toast.error('A URL da API não pode ficar vazia.');
      return;
    }
    setApiBaseUrl(trimmed);
    toast.success('URL da API atualizada!');
    testConnection(trimmed);
    setModalOpen(false);
  };

  const handleResetNetwork = () => {
    setApiUrl(DEFAULT_URL);
    setApiBaseUrl(DEFAULT_URL);
    toast.success('URL restaurada para localhost.');
    testConnection(DEFAULT_URL);
  };

  async function handleSubmit(e) {
    e.preventDefault();
    setError('');
    setLoading(true);
    try {
      await login(email, password);
      navigate('/dashboard');
    } catch (err) {
      if (err.response?.data?.code === 'INVALID_CREDENTIALS') {
        setError('Email ou senha inválidos');
      } else {
        setError('Erro ao fazer login. Tente novamente.');
      }
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className={styles.container}>
      <button
        type="button"
        className={styles.settingsBtn}
        onClick={handleOpenModal}
        title="Configurar Rede / API"
      >
        <Settings size={20} />
      </button>

      <div className={styles.imageSide}>
        <div className={styles.imageOverlay}>
          <TrendingUp size={48} color="white" />
          <h2>ZenTriq</h2>
          <p>Controle seu dinheiro. Realize seus planos.</p>
        </div>
      </div>
      <div className={styles.formSide}>
        <div className={styles.formWrapper}>
          <div className={styles.mobileLogo}>
            <TrendingUp size={32} color="#1D9E75" />
            <h2>ZenTriq</h2>
          </div>
          <h1 className={styles.formTitle}>Entrar</h1>
          <form onSubmit={handleSubmit} className={styles.form}>
            <div className={styles.field}>
              <label>Email</label>
              <input
                type="email"
                value={email}
                onChange={e => setEmail(e.target.value)}
                placeholder="seu@email.com"
                required
              />
            </div>
            <div className={styles.field}>
              <label>Senha</label>
              <div className={styles.passwordWrapper}>
                <input
                  type={showPassword ? 'text' : 'password'}
                  value={password}
                  onChange={e => setPassword(e.target.value)}
                  placeholder="Sua senha"
                  required
                />
                <button
                  type="button"
                  className={styles.eyeBtn}
                  onClick={() => setShowPassword(!showPassword)}
                >
                  {showPassword ? <EyeOff size={18} /> : <Eye size={18} />}
                </button>
              </div>
            </div>
            {error && <div className={styles.errorAlert}>{error}</div>}
            <button
              type="submit"
              className={styles.submitBtn}
              disabled={loading}
            >
              {loading ? 'Entrando...' : 'Entrar'}
            </button>
            <p className={styles.linkText}>
              Não tem conta? <Link to="/register">Criar conta</Link>
            </p>
          </form>
        </div>
      </div>

      <Modal
        isOpen={modalOpen}
        onClose={() => setModalOpen(false)}
        title="Configuração de Rede / API"
        size="sm"
      >
        <div className={styles.networkModalBody}>
          <p className={styles.networkDesc}>
            Configure o endereço do servidor backend. Ao rodar no celular, substitua <code>localhost</code> pelo IP do seu computador na rede local (ex: <code>http://192.168.1.100:3001/api</code>).
          </p>
          
          <div className={styles.field}>
            <label>Endereço da API</label>
            <input
              type="text"
              value={apiUrl}
              onChange={e => setApiUrl(e.target.value)}
              placeholder="http://192.168.1.100:3001/api"
            />
          </div>

          <div className={styles.networkStatus}>
            {checking ? (
              <span className={styles.statusChecking}>
                <RefreshCw size={14} className={styles.spin} /> Verificando conexão...
              </span>
            ) : status === 'ok' ? (
              <span className={styles.statusOk}>
                <Wifi size={14} /> Conectado ao servidor
              </span>
            ) : status === 'error' ? (
              <span className={styles.statusError}>
                <WifiOff size={14} /> Servidor inacessível
              </span>
            ) : null}
          </div>

          <div className={styles.modalActions}>
            <button
              type="button"
              className={styles.modalResetBtn}
              onClick={handleResetNetwork}
            >
              Padrão
            </button>
            <button
              type="button"
              className={styles.modalCancelBtn}
              onClick={() => setModalOpen(false)}
            >
              Cancelar
            </button>
            <button
              type="button"
              className={styles.modalSaveBtn}
              onClick={handleSaveNetwork}
            >
              Salvar
            </button>
          </div>
        </div>
      </Modal>
    </div>
  );
}
