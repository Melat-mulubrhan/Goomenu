import { useNavigate } from 'react-router-dom';

export default function NotFound() {
  const navigate = useNavigate();

  return (
    <div style={{
      minHeight: '100vh',
      display: 'flex',
      alignItems: 'center',
      justifyContent: 'center',
      background: '#0F172A',
      color: 'white',
      padding: '20px'
    }}>
      <div style={{
        maxWidth: '500px',
        textAlign: 'center'
      }}>
        <h1 style={{
          fontSize: '80px',
          margin: '0',
          background: 'linear-gradient(135deg, #6366F1, #8B5CF6)',
          WebkitBackgroundClip: 'text',
          WebkitTextFillColor: 'transparent'
        }}>
          404
        </h1>
        <h2 style={{ color: '#F1F5F9', marginTop: '10px' }}>
          Page Not Found
        </h2>
        <p style={{ color: '#94A3B8', margin: '20px 0 30px' }}>
          The page you're looking for doesn't exist or has been moved.
        </p>
        <button
          onClick={() => navigate('/')}
          style={{
            padding: '12px 30px',
            background: '#6366F1',
            color: 'white',
            border: 'none',
            borderRadius: '8px',
            fontSize: '16px',
            cursor: 'pointer',
            transition: 'all 0.3s'
          }}
          onMouseEnter={(e) => {
            e.target.style.background = '#4F46E5';
            e.target.style.transform = 'scale(1.05)';
          }}
          onMouseLeave={(e) => {
            e.target.style.background = '#6366F1';
            e.target.style.transform = 'scale(1)';
          }}
        >
          Go Home
        </button>
      </div>
    </div>
  );
}