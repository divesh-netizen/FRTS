import api from "../config/axios"

export const getOrganizations = async () => {
  const response = await api.get("/api/organizations/")
  return response.data
}

export const registerUser = async (data) => {
  const response = await api.post("/api/users/", data)
  return response.data
}