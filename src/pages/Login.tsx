import { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import api from "../config/axios";
import { showError, showSuccess } from "../services/notificationService";
import { setToken, isAuthenticated } from "../utils/auth";
import { parseApiError } from "../utils/errorHandle";

const Login = ({ setIsAuth }) => {
  const navigate = useNavigate();

  const [formData, setFormData] = useState({
    username: "",
    password: ""
  });

  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    if (isAuthenticated()) {
      navigate("/dashboard", { replace: true });
    }
  }, [navigate]);

  const handleChange = e => {
    setFormData({
      ...formData,
      [e.target.name]: e.target.value
    });

    if (error) setError("");
  };

  const handleSubmit = async e => {
    e.preventDefault();
    setError("");
    setLoading(true);

    try {
      const response = await api.post("/api/users/token/", {
        username: formData.username,
        password: formData.password
      });

      const accessToken =
        response.data?.access_token || response.data?.token;

      if (!accessToken) {
        throw new Error("No access token received");
      }

      setToken(accessToken);
      localStorage.setItem("username", formData.username);
      setIsAuth(true);

      showSuccess(`Welcome back, ${formData.username}!`);
      navigate("/dashboard", { replace: true });
    } catch (err) {
      const apiError = parseApiError(err);
      const errorMessage =
        apiError || "Login failed. Please check your credentials.";

      setError(errorMessage);
      showError(errorMessage);
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="login-page fade-in pattern-scales">
      <div className="login-container">
        <div className="login-form-wrapper card decorative-border">
          <div className="login-header">
            <h2 className="login-title heading-secondary text-black">
              Welcome Back
            </h2>
          </div>

          <form onSubmit={handleSubmit} className="login-form">
            <div className="form-group">
              <label htmlFor="username" className="form-label">
                Username
              </label>
              <input
                type="text"
                id="username"
                name="username"
                value={formData.username}
                onChange={handleChange}
                className="form-input"
                placeholder="Enter your username"
                autoComplete="username"
                required
              />
            </div>

            <div className="form-group">
              <label htmlFor="password" className="form-label">
                Password
              </label>
              <input
                type="password"
                id="password"
                name="password"
                value={formData.password}
                onChange={handleChange}
                className="form-input"
                placeholder="Enter your password"
                autoComplete="current-password"
                required
              />
            </div>

            {error && (
              <div className="error-message">
                {error}
              </div>
            )}

            <button
              type="submit"
              className="btn btn-primary login-btn"
              disabled={loading}
            >
              {loading ? (
                <>
                  <div className="loading-spinner"></div>
                  Signing In...
                </>
              ) : (
                "Sign In"
              )}
            </button>
          </form>
        </div>
      </div>
    </div>
  );
};

export default Login;
