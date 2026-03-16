export const setToken = (token) => {
  if (token && token.trim()) {
    localStorage.setItem('access_token', token);
    window.dispatchEvent(new CustomEvent('auth-login'));
  }
};

export const getToken = () => {
  const token = localStorage.getItem('access_token');
  return token;
};

export const removeToken = () => {
  localStorage.removeItem('access_token');
  localStorage.removeItem('token');
  window.dispatchEvent(new CustomEvent('auth-logout'));
};

export const logout = (shouldBroadcast = true) => {
  removeToken();
};

export const isAuthenticated = () => {
  const token = getToken();
  return token !== null && token !== undefined && token !== '' && token.trim() !== '';
};