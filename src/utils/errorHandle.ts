//a seperatefile to handle api errors avoid repeating code in components
export const parseApiError = (err, defaultMessage = "An error occurred") => {
  let errorMessage = defaultMessage;

  if (err.response?.data) {
    const errorData = err.response.data;

    if (typeof errorData === "object") {
      if (Array.isArray(errorData.detail)) {
        errorMessage = errorData.detail
          .map(e => e.msg)
          .join(", ");
      } else {
        // Handle cases where the object might be complex or just key-value pairs
        // We flatten values to join them into a string
        errorMessage = Object.values(errorData).flat().join(", ");
      }
    } else {
      errorMessage = errorData;
    }
  }

  return errorMessage;
};
