import { useEffect, useState } from "react"
import { Link, useNavigate } from "react-router-dom"
import { showError, showSuccess } from "../services/notificationService"
import { parseApiError } from "../utils/errorHandle"
import { getOrganizations, registerUser } from "../services/authService"

const Register = () => {
  const [formData, setFormData] = useState({
    username: "",
    email: "",
    password: "",
    organization: ""
  })

  const [organizations, setOrganizations] = useState([])
  const [error, setError] = useState("")
  const [loading, setLoading] = useState(false)
  const [loadingOrgs, setLoadingOrgs] = useState(true)
  const navigate = useNavigate()

  // Fetch organizations on component mount
  useEffect(() => {
    const fetchOrganizations = async () => {
      try {
        const response = await getOrganizations()
        setOrganizations(response.data)
      } catch (err) {
        console.error("Failed to fetch organizations:", err)
        showError("Failed to load organizations. Please refresh the page.")
      } finally {
        setLoadingOrgs(false)
      }
    }

    fetchOrganizations()
  }, [])

  const handleChange = e => {
    setFormData({
      ...formData,
      [e.target.name]: e.target.value
    })

    if (error) setError("")
  }

  const handleSubmit = async e => {
    e.preventDefault()
    setError("")
    setLoading(true)

    try {
      await registerUser({
        username: formData.username,
        email: formData.email,
        password: formData.password,
        organization: formData.organization
      })

      showSuccess("Account created successfully! Please sign in.")
      navigate("/login")
    } catch (err) {
      let errorMessage = "Registration failed. Please try again."

      const apiError = parseApiError(err, null);
      if (apiError) {
        errorMessage = apiError;
      }

      setError(errorMessage)
      showError(errorMessage)
    } finally {
      setLoading(false)
    }
  }

  return (
    <div className="register-page fade-in pattern-scales">
      <div className="register-container">
        <div className="register-form-wrapper card decorative-border">
          <div className="register-header">
            <h2 className="register-title heading-secondary text-black">
              Create Your Account
            </h2>
            
          </div>

          <form onSubmit={handleSubmit} className="register-form">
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
              <label htmlFor="email" className="form-label">
                Email Address
              </label>
              <input
                type="email"
                id="email"
                name="email"
                value={formData.email}
                onChange={handleChange}
                className="form-input"
                placeholder="Enter your email"
                autoComplete="email"
                required
              />
            </div>

            <div className="form-group">
              <label htmlFor="organization" className="form-label">
                Organization
              </label>
              {loadingOrgs ? (
                <div className="form-input" style={{ display: 'flex', alignItems: 'center', color: '#666' }}>
                  <div className="loading-spinner" style={{ width: '16px', height: '16px', marginRight: '8px' }}></div>
                  Loading organizations...
                </div>
              ) : (
                <select
                  id="organization"
                  name="organization"
                  value={formData.organization}
                  onChange={handleChange}
                  className="form-input"
                  autoComplete="organization"
                  required
                >
                  <option value="">Select an organization</option>
                  {organizations.map((org) => (
                    <option key={org.id} value={org.id}>
                      {org.name}
                    </option>
                  ))}
                </select>
              )}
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
                placeholder="Create a password"
                autoComplete="new-password"
                required
              />
            </div>

            {error && <div className="error-message">{error}</div>}

            <button
              type="submit"
              className="btn btn-primary register-btn"
              disabled={loading || loadingOrgs}
            >
              {loading ? (
                <>
                  <div className="loading-spinner"></div>
                  Creating Account...
                </>
              ) : loadingOrgs ? (
                <>
                  <div className="loading-spinner"></div>
                  Loading...
                </>
              ) : (
                "Create Account"
              )}
            </button>
          </form>

          <div className="register-footer">
            <p className="text-body text-black" style={{ textAlign: 'center' }}>
              Already have an account?{" "}
              <Link to="/login" className="register-link text-primary bio-sans-bold">
                Sign in
              </Link>
            </p>
          </div>
        </div>
      </div>
    </div>
  )
}

export default Register
