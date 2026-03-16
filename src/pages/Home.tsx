import { Link } from 'react-router-dom';

const Home = ({ isAuthenticated }) => {
  return (
    <div className="home-page fade-in pattern-waves">
      <div className="home-container">
        <div className="home-content decorative-border">
          <h1 className="home-title heading-primary text-primary">
            VisBi
          </h1>

          <p
            className="text-body text-black mb-6"
            style={{
              fontSize: '1.2rem',
              textAlign: 'center',
              maxWidth: '600px',
              margin: '0 auto 2rem'
            }}
          >
            Advanced visualization and business intelligence platform for modern data analysis
          </p>

          <div className="home-buttons">
            {isAuthenticated ? (
              <Link to="/dashboard" className="btn btn-primary">
                Go to Dashboard
              </Link>
            ) : (
              <Link to="/login" className="btn btn-accent">
                Sign In
              </Link>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};

export default Home;
